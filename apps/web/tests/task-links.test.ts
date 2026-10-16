import { describe, expect, it } from 'vitest';
import { taskTitleParts } from '@myactivity/shared/domain/task-links';

describe('task title links', () => {
  it('shortens pasted URLs without discarding their paths or query parameters', () => {
    const parts = taskTitleParts('Read https://www.example.com/docs?a=1.');
    expect(parts[1]).toMatchObject({
      url: 'https://www.example.com/docs?a=1',
      label: 'example.com',
    });
    expect(parts.map((part) => part.text).join('')).toBe(
      'Read https://www.example.com/docs?a=1.',
    );
  });
  it('preserves custom labels and multiple links', () => {
    const links = taskTitleParts(
      '[Design](https://figma.com/file/123) and https://example.com',
    ).filter((part) => part.url);
    expect(links.map((part) => part.label)).toEqual(['Design', 'example.com']);
  });
  it('does not turn unsafe schemes or malformed URLs into links', () => {
    expect(
      taskTitleParts('[Run](javascript:alert(1)) https://').some(
        (part) => part.url,
      ),
    ).toBe(false);
  });
  it('handles several pasted URLs separated by spaces and newlines', () => {
    const title =
      'References https://react.dev/learn\nhttps://vercel.com/docs https://linear.app/docs.';
    const parts = taskTitleParts(title);
    expect(parts.filter((part) => part.url).map((part) => part.url)).toEqual([
      'https://react.dev/learn',
      'https://vercel.com/docs',
      'https://linear.app/docs',
    ]);
    expect(parts.map((part) => part.text).join('')).toBe(title);
  });
  it('keeps same-site links distinct, including their full query strings', () => {
    const parts = taskTitleParts(
      'https://example.com/one?id=1&mode=preview https://example.com/two?id=2',
    ).filter((part) => part.url);
    expect(parts).toHaveLength(2);
    expect(parts[0].url).toBe('https://example.com/one?id=1&mode=preview');
    expect(parts[1].url).toBe('https://example.com/two?id=2');
    expect(parts[0].start).not.toBe(parts[1].start);
  });
});
