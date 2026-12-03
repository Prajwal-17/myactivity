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
  it('renders lists, checklists, and links in descriptions', () => {
    const html = renderToStaticMarkup(
      <MarkdownPreview
        text={'- Item\n- [ ] Todo\n\n1. First\n\nhttps://example.com'}
        onToggleTask={() => {}}
      />,
    );
    expect(html).toContain('<ul');
    expect(html).toContain('<ol');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('href="https://example.com"');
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
