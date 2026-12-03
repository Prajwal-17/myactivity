import { describe, expect, it } from 'vitest';
import { toggleMarkdownTask } from '../src/domain/markdown';

describe('toggleMarkdownTask', () => {
  it('toggles only the selected task line and preserves other content', () => {
    const markdown =
      '```md\n- [ ] example\n```\n\n- [ ] First\n  - [x] Nested\n\n> - [ ] Quoted';
    const changed = toggleMarkdownTask(markdown, 6);
    expect(changed).toBe(markdown.replace('  - [x] Nested', '  - [ ] Nested'));
    expect(toggleMarkdownTask(changed, 6)).toBe(markdown);
    expect(toggleMarkdownTask(markdown, 8)).toBe(
      markdown.replace('> - [ ] Quoted', '> - [x] Quoted'),
    );
  });
});
