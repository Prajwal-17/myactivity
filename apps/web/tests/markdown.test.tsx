import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MarkdownPreview } from '../src/components/MarkdownPreview';
import { toggleMarkdownTask } from '@myactivity/shared/domain/markdown';

const handlers = vi.hoisted(() => [] as (() => void)[]);
vi.mock('../src/components/ui/checkbox', () => ({
  Checkbox: (props: { onCheckedChange: () => void; checked: boolean }) => {
    handlers.push(props.onCheckedChange);
    return <input type="checkbox" checked={props.checked} readOnly />;
  },
}));
describe('Markdown task preview', () => {
  it('highlights visible search matches while preserving Markdown and link destinations', () => {
    const html = renderToStaticMarkup(
      <MarkdownPreview
        text="**Café** and [courage](https://example.test/courage), including `courage`."
        highlightWords={['cafe', 'courage']}
        onToggleTask={() => {}}
      />,
    );
    expect(html.match(/<mark /g)).toHaveLength(3);
    expect(html).toMatch(/<strong><mark[^>]*>Café<\/mark><\/strong>/);
    expect(html).toContain('href="https://example.test/courage"');
    expect(html).toMatch(/<code[^>]*><mark[^>]*>courage<\/mark><\/code>/);
  });
  it('toggles the rendered task source, ignoring fenced examples and preserving other content', () => {
    handlers.length = 0;
    const markdown =
      '```md\n- [ ] example\n```\n\n- [ ] First\n  - [x] Nested\n\n> - [ ] Quoted';
    const lines: number[] = [];
    renderToStaticMarkup(
      <MarkdownPreview
        text={markdown}
        onToggleTask={(line) => lines.push(line)}
      />,
    );
    handlers.forEach((toggle) => toggle());
    expect(lines).toEqual([5, 6, 8]);
    const changed = toggleMarkdownTask(markdown, lines[1]);
    expect(changed).toBe(markdown.replace('  - [x] Nested', '  - [ ] Nested'));
    expect(toggleMarkdownTask(changed, lines[1])).toBe(markdown);
  });
  it('renders GFM while omitting raw HTML and unsafe links', () => {
    const html = renderToStaticMarkup(
      <MarkdownPreview
        text={
          '**Bold**\n\n<script>alert(1)</script>\n\n[bad](javascript:alert(1))'
        }
        onToggleTask={() => {}}
      />,
    );
    expect(html).toContain('<strong>Bold</strong>');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('javascript:');
  });
});
