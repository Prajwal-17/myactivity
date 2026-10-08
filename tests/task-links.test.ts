import { describe, expect, it } from 'vitest';
import { taskTitleParts } from '../src/lib/task-links';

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
});
