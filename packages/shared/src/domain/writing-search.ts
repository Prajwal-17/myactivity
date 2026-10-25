import { sortWriting, writingDate, type WritingEntry } from './writing';

export const WRITING_SEARCH_MAX_LENGTH = 200;
type Word = { value: string; start: number; end: number; position: number };
type Document = {
  entry: WritingEntry;
  text: string;
  words: Word[];
  dateWords: Word[];
};
export type WritingSearchResult = {
  entry: WritingEntry;
  excerpt: string;
  matchedWords: string[];
  score: number;
};
export type WritingHighlightPart = { text: string; match: boolean };

const fold = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/æ/g, 'ae')
    .replace(/œ/g, 'oe');
function words(text: string): Word[] {
  return [...text.matchAll(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu)].map(
    (match, position) => ({
      value: fold(match[0]),
      start: match.index,
      end: match.index + match[0].length,
      position,
    }),
  );
}

function plainText(markdown: string) {
  const entities: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
  };
  return markdown
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/!?\[([^\]]*)\]\[[^\]]*\]/g, '$1')
    .replace(/^\s*\[[^\]]+\]:.*$/gm, '')
    .replace(/^\s*(```|~~~)[^\n]*$/gm, '')
    .replace(/<[^>]*>/g, '')
    .replace(/^\s{0,3}(?:#{1,6}\s+|>\s*|[-+*]\s+|\d+[.)]\s+)/gm, '')
    .replace(/\[[ xX]\]\s*/g, '')
    .replace(/[*_`~]/g, '')
    .replace(
      /&(amp|lt|gt|quot|apos|nbsp);/gi,
      (_, name: string) => entities[name.toLowerCase()],
    )
    .replace(/\s+/gu, ' ')
    .trim();
}

export function createWritingSearchIndex(entries: WritingEntry[]) {
  const documents: Document[] = sortWriting(entries).map((entry) => {
    const text = plainText(entry.content);
    return {
      entry,
      text,
      words: words(text),
      dateWords: words(`${entry.date} ${writingDate(entry.date, entry.time)}`),
    };
  });
  const frequencies = new Map<string, number>();
  for (const document of documents)
    for (const word of new Set(
      [...document.words, ...document.dateWords].map((item) => item.value),
    ))
      frequencies.set(word, (frequencies.get(word) ?? 0) + 1);
  return {
    documents,
    frequencies,
    averageLength:
      documents.reduce((total, document) => total + document.words.length, 0) /
        (documents.length || 1) || 1,
  };
}
export type WritingSearchIndex = ReturnType<typeof createWritingSearchIndex>;

// Banded Damerau–Levenshtein: insertions, deletions, substitutions and adjacent
// transpositions, with an early exit and bounded work for long input.
function distance(a: string, b: string, limit: number) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  let beforePrevious = previous;
  for (let i = 1; i <= a.length; i++) {
    const current = Array<number>(b.length + 1).fill(limit + 1);
    current[0] = i;
    let minimum = limit + 1;
    for (
      let j = Math.max(1, i - limit);
      j <= Math.min(b.length, i + limit);
      j++
    ) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        current[j] = Math.min(current[j], beforePrevious[j - 2] + 1);
      minimum = Math.min(minimum, current[j]);
    }
    if (minimum > limit) return limit + 1;
    beforePrevious = previous;
    previous = current;
  }
  return previous[b.length];
}

function similarity(term: string, word: string) {
  if (term === word) return 1;
  if (term.length >= 2 && word.startsWith(term)) return 0.78;
  if (term.length >= 3 && word.includes(term)) return 0.48;
  if (
    term.length < 4 ||
    term.length > 40 ||
    word.length > 40 ||
    !/^\p{L}+$/u.test(term) ||
    !/^\p{L}+$/u.test(word)
  )
    return 0;
  const limit = term.length >= 8 ? 2 : 1;
  const edits = distance(term, word, limit);
  return edits <= limit ? (edits === 1 ? 0.58 : 0.36) : 0;
}

type Match = Word & { term: number; quality: number };
function excerpt(text: string, matches: Match[]) {
  if (text.length <= 200) return text;
  let bestStart = 0;
  let bestScore = -1;
  let right = 0;
  const counts = new Map<number, number>();
  let quality = 0;
  // Choose the window covering the most distinct terms, rather than always
  // showing the start of an entry or an isolated first occurrence.
  for (let left = 0; left < matches.length; left++) {
    const start = Math.max(0, matches[left].start - 35);
    while (right < matches.length && matches[right].end <= start + 190) {
      const match = matches[right++];
      counts.set(match.term, (counts.get(match.term) ?? 0) + 1);
      quality += match.quality;
    }
    const score = counts.size * 100 + Math.min(quality, 20);
    if (score > bestScore) {
      bestScore = score;
      bestStart = start;
    }
    const removed = matches[left];
    const count = (counts.get(removed.term) ?? 1) - 1;
    if (count) counts.set(removed.term, count);
    else counts.delete(removed.term);
    quality -= removed.quality;
  }
  const boundary = text.lastIndexOf(' ', bestStart);
  const start =
    bestStart && boundary >= bestStart - 25 ? boundary + 1 : bestStart;
  let end = Math.min(text.length, start + 200);
  if (end < text.length) {
    const boundary = text.lastIndexOf(' ', end);
    if (boundary > end - 25) end = boundary;
  }
  return `${start ? '…' : ''}${text.slice(start, end).trim()}${end < text.length ? '…' : ''}`;
}

const stopWords = new Set([
  'a',
  'an',
  'the',
  'and',
  'of',
  'to',
  'in',
  'on',
  'for',
  'with',
  'at',
]);
export function searchWriting(
  index: WritingSearchIndex,
  query: string,
): WritingSearchResult[] {
  const phraseWords = words(query.slice(0, WRITING_SEARCH_MAX_LENGTH)).map(
    (word) => word.value,
  );
  const queryWords = [...new Set(phraseWords)];
  if (!queryWords.length) return [];
  const meaningful = queryWords.filter((word) => !stopWords.has(word));
  const terms =
    queryWords.length > 1 && meaningful.length ? meaningful : queryWords;
  const candidates = terms.map((term) => {
    const matches = new Map<string, number>();
    for (const word of index.frequencies.keys()) {
      const quality = similarity(term, word);
      if (quality) matches.set(word, quality);
    }
    return matches;
  });
  const results: WritingSearchResult[] = [];
  for (const document of index.documents) {
    const bodyMatches: Match[] = [];
    const matchedWords = new Set<string>();
    let score = 0;
    let complete = true;
    let exact = true;
    for (let term = 0; term < terms.length; term++) {
      const literal = [...document.words, ...document.dateWords].some(
        (word) =>
          candidates[term].has(word.value) && word.value.includes(terms[term]),
      );
      let best = 0;
      let frequency = 0;
      let rarity = 0;
      for (const word of document.words) {
        const quality = candidates[term].get(word.value) ?? 0;
        if (!quality || (literal && !word.value.includes(terms[term])))
          continue;
        bodyMatches.push({ ...word, term, quality });
        matchedWords.add(word.value);
        best = Math.max(best, quality);
        frequency += quality;
        rarity = Math.max(
          rarity,
          Math.log(
            1 +
              (index.documents.length -
                index.frequencies.get(word.value)! +
                0.5) /
                (index.frequencies.get(word.value)! + 0.5),
          ),
        );
      }
      for (const word of document.dateWords) {
        const quality = candidates[term].get(word.value) ?? 0;
        if (quality && (!literal || word.value.includes(terms[term]))) {
          matchedWords.add(word.value);
          best = Math.max(best, quality * 0.6);
          frequency += quality * 0.2;
        }
      }
      if (!best) {
        complete = false;
        break;
      }
      exact &&= best === 1;
      // BM25-style frequency saturation and length normalization keep repeated
      // keywords in a long entry from overwhelming a concise, precise match.
      const saturated = Math.min(frequency, 3);
      score +=
        (best * (1 + rarity) * saturated * 2.2) /
        (saturated +
          1.2 * (0.25 + (0.75 * document.words.length) / index.averageLength));
    }
    if (!complete) continue;
    if (exact) score += 4;
    const phrase = document.words.map((word) => word.value).join(' ');
    if (` ${phrase} `.includes(` ${phraseWords.join(' ')} `)) score += 12;
    bodyMatches.sort((a, b) => a.start - b.start || a.term - b.term);
    if (terms.length > 1 && bodyMatches.length) {
      let left = 0;
      let shortest = Infinity;
      const counts = new Map<number, number>();
      for (let right = 0; right < bodyMatches.length; right++) {
        const match = bodyMatches[right];
        counts.set(match.term, (counts.get(match.term) ?? 0) + 1);
        while (counts.size === terms.length) {
          shortest = Math.min(
            shortest,
            match.position - bodyMatches[left].position + 1,
          );
          const removed = bodyMatches[left++];
          const count = counts.get(removed.term)! - 1;
          if (count) counts.set(removed.term, count);
          else counts.delete(removed.term);
        }
      }
      if (Number.isFinite(shortest))
        score += 5 / (1 + Math.max(0, shortest - terms.length));
    }
    results.push({
      entry: document.entry,
      excerpt: excerpt(document.text, bodyMatches),
      matchedWords: [...matchedWords],
      score,
    });
  }
  // The index is newest-first, so stable ties remain predictable.
  return results.sort((a, b) => b.score - a.score);
}

export function highlightWritingText(
  text: string,
  matchedWords: readonly string[],
): WritingHighlightPart[] {
  const matches = new Set(matchedWords);
  const parts: WritingHighlightPart[] = [];
  let cursor = 0;
  for (const word of words(text)) {
    if (!matches.has(word.value)) continue;
    if (word.start > cursor)
      parts.push({ text: text.slice(cursor, word.start), match: false });
    parts.push({ text: text.slice(word.start, word.end), match: true });
    cursor = word.end;
  }
  if (cursor < text.length)
    parts.push({ text: text.slice(cursor), match: false });
  return parts;
}
