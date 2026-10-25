import { expect, test } from 'vitest';
import { writingEntrySchema } from '../src/domain/writing';
import {
  createWritingSearchIndex,
  searchWriting,
  highlightWritingText,
} from '../src/domain/writing-search';

const entry = (id: string, content: string, date = '2026-10-25') =>
  writingEntrySchema.parse({
    id,
    content,
    date,
    time: '17:30',
    createdAt: date + 'T12:00:00.000Z',
    updatedAt: date + 'T12:00:00.000Z',
  });
const find = (entries: ReturnType<typeof entry>[], query: string) =>
  searchWriting(createWritingSearchIndex(entries), query);

test('exact phrases and nearby terms rank ahead of dispersed, reversed and approximate matches', () => {
  const results = find(
    [
      entry('dispersed', 'Fear ' + 'something else '.repeat(40) + 'courage.'),
      entry('reversed', 'Courage follows fear.'),
      entry('exact', 'I am overcoming fear with courage.', '2020-01-01'),
      entry('typo', 'Overcoming feer with courage.'),
      entry('unrelated', 'Just a quiet morning.'),
    ],
    'overcoming fear',
  );
  expect(results.map((item) => item.entry.id)).toEqual(['exact', 'typo']);
  expect(
    find(
      [
        entry('far', 'Fear ' + 'a little space '.repeat(40) + 'courage.'),
        entry('near', 'Fear and courage belong together.'),
        entry('phrase', 'Fear courage.', '2020-01-01'),
      ],
      'fear courage',
    ).map((item) => item.entry.id),
  ).toEqual(['phrase', 'near', 'far']);
});

test('matches words in any order, ignores incidental stop words, and requires all meaningful terms', () => {
  const notes = [
    entry('both', 'A quiet walk helps me notice things.'),
    entry('one', 'A quiet room.'),
    entry('other', 'A long walk.'),
  ];
  expect(find(notes, 'the WALK, quiet').map((item) => item.entry.id)).toEqual([
    'both',
  ]);
  expect(find(notes, 'quiet missingword')).toEqual([]);
  expect(find(notes, '   ')).toEqual([]);
  expect(find(notes, '.*[()]+')).toEqual([]);
});

test('supports prefixes, substrings and bounded spelling corrections without fuzzy matching numbers', () => {
  const notes = [
    entry('exact', 'Courage helps me focus.'),
    entry('prefix', 'Courageous and focused.'),
    entry('substring', 'I refocus.'),
  ];
  expect(find(notes, 'focus').map((item) => item.entry.id)).toEqual([
    'exact',
    'prefix',
    'substring',
  ]);
  expect(find(notes, 'foucs')[0].entry.id).toBe('exact');
  expect(find(notes, 'courge')[0].entry.id).toBe('exact');
  expect(find([entry('year', 'Remember 1234.')], '1235')).toEqual([]);
  expect(find(notes, 'zzzzzz')).toEqual([]);
});

test('preserves Unicode text and highlights accent-insensitive matches without breaking emoji or combining marks', () => {
  const text = '🙂 CAFÉ, cafe\u0301 and naïve ideas. हिंदी';
  const results = find([entry('unicode', text)], 'cafe naive');
  expect(results).toHaveLength(1);
  const parts = highlightWritingText(text, results[0].matchedWords);
  expect(parts.map((part) => part.text).join('')).toBe(text);
  expect(parts.filter((part) => part.match).map((part) => part.text)).toEqual([
    'CAFÉ',
    'cafe\u0301',
    'naïve',
  ]);
  expect(find([entry('unicode', text)], 'हिंदी')).toHaveLength(1);
  expect(find([entry('unicode', text)], 'हदी')).toEqual([]);
});

test('an exact match does not highlight unrelated words that merely resemble the term', () => {
  const text = 'I fear the unknown, but I hear the birds and see a bear.';
  const result = find([entry('precise', text)], 'fear')[0];
  expect(
    highlightWritingText(text, result.matchedWords)
      .filter((part) => part.match)
      .map((part) => part.text),
  ).toEqual(['fear']);
});

test('shows a readable passage around the strongest matches, including words late in a long entry', () => {
  const result = find(
    [
      entry(
        'late',
        'An ordinary morning. '.repeat(30) +
          '\n\n**Courage** and [curiosity](https://irrelevant.example/private) matter together. More filler. '.repeat(
            4,
          ),
      ),
    ],
    'courage curiosity',
  )[0];
  expect(result.excerpt.startsWith('…')).toBe(true);
  expect(result.excerpt).toContain('Courage and curiosity matter together');
  expect(result.excerpt.length).toBeLessThanOrEqual(202);
  expect(result.excerpt).not.toMatch(/\*\*|https:|\]\(/);
  expect(
    find(
      [
        entry(
          'link',
          '[A quiet walk](https://hidden.example/secret) &amp; rest.',
        ),
      ],
      'secret',
    ),
  ).toEqual([]);
});

test('precise short entries outrank keyword stuffing and equal matches keep newest-first order', () => {
  expect(
    find(
      [
        entry('stuffed', 'focus '.repeat(300)),
        entry('short', 'Focus.', '2020-01-01'),
      ],
      'focus',
    )[0].entry.id,
  ).toBe('short');
  expect(
    find(
      [entry('old', 'Quiet walk.', '2020-01-01'), entry('new', 'Quiet walk.')],
      'quiet walk',
    ).map((item) => item.entry.id),
  ).toEqual(['new', 'old']);
  expect(find([entry('date', 'A memory.')], '25 Oct 2026')).toHaveLength(1);
});
