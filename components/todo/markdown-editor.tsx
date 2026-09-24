'use client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { CheckSquare2, List, ListOrdered } from 'lucide-react';
import type { Doc } from '@/lib/core/types';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { iconButtonClass } from './styles';

function textFromNode(node: Doc): string {
  if (node.text) return node.text;
  const content = node.content ?? [];
  if (node.type === 'bulletList')
    return content.map((item) => `- ${textFromNode(item)}`).join('\n');
  if (node.type === 'orderedList')
    return content
      .map((item, index) => `${index + 1}. ${textFromNode(item)}`)
      .join('\n');
  if (node.type === 'taskList')
    return content
      .map(
        (item) =>
          `- [${item.attrs?.checked ? 'x' : ' '}] ${textFromNode(item)}`,
      )
      .join('\n');
  const separator = [
    'doc',
    'paragraph',
    'heading',
    'listItem',
    'taskItem',
  ].includes(node.type)
    ? '\n'
    : '';
  return content.map(textFromNode).filter(Boolean).join(separator);
}

export function docToMarkdown(doc: Doc) {
  return textFromNode(doc)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function markdownToDoc(markdown: string): Doc {
  return {
    type: 'doc',
    content: markdown
      ? [{ type: 'paragraph', content: [{ type: 'text', text: markdown }] }]
      : [{ type: 'paragraph' }],
  };
}

function MarkdownView({ value }: { value: string }) {
  const lines = value.split('\n');
  const output: ReactNode[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (/^- \[[ xX]\] /.test(line)) {
      const items: ReactNode[] = [];
      while (index < lines.length && /^- \[[ xX]\] /.test(lines[index])) {
        const current = lines[index];
        const checked = /^- \[[xX]\]/.test(current);
        items.push(
          <li key={index} className="flex items-start gap-2">
            <span
              className={`mt-0.5 grid size-3.5 shrink-0 place-items-center rounded-[3px] border text-[9px] ${checked ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/60'}`}
              aria-hidden="true"
            >
              {checked ? '✓' : ''}
            </span>
            <span
              className={checked ? 'text-muted-foreground line-through' : ''}
            >
              {current.replace(/^- \[[ xX]\] /, '')}
            </span>
          </li>,
        );
        index += 1;
      }
      output.push(
        <ul key={`tasks-${index}`} className="my-1.5 grid list-none gap-1 pl-0">
          {items}
        </ul>,
      );
      continue;
    }
    if (/^- /.test(line)) {
      const items: ReactNode[] = [];
      while (index < lines.length && /^- /.test(lines[index])) {
        items.push(<li key={index}>{lines[index].slice(2)}</li>);
        index += 1;
      }
      output.push(
        <ul
          key={`bullets-${index}`}
          className="my-1.5 list-disc space-y-1 pl-5"
        >
          {items}
        </ul>,
      );
      continue;
    }
    if (/^\d+\. /.test(line)) {
      const items: ReactNode[] = [];
      while (index < lines.length && /^\d+\. /.test(lines[index])) {
        items.push(<li key={index}>{lines[index].replace(/^\d+\. /, '')}</li>);
        index += 1;
      }
      output.push(
        <ol
          key={`numbers-${index}`}
          className="my-1.5 list-decimal space-y-1 pl-5"
        >
          {items}
        </ol>,
      );
      continue;
    }
    if (line.trim()) output.push(<p key={index}>{line}</p>);
    else output.push(<br key={index} />);
    index += 1;
  }
  return <div className="text-[16px] leading-6 text-foreground">{output}</div>;
}

export function DescriptionEditor({
  value,
  onChange,
}: {
  value: Doc;
  onChange: (doc: Doc) => void | Promise<void>;
}) {
  const initial = docToMarkdown(value);
  const [draft, setDraft] = useState(initial);
  const textarea = useRef<HTMLTextAreaElement>(null);
  useEffect(() => setDraft(docToMarkdown(value)), [value]);

  const insertLine = (prefix: string) => {
    const field = textarea.current;
    if (!field) return;
    const start = field.selectionStart;
    const lineStart = draft.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    setDraft(`${draft.slice(0, lineStart)}${prefix}${draft.slice(lineStart)}`);
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(start + prefix.length, start + prefix.length);
    });
  };

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-background focus-within:border-ring">
      <div className="flex h-8 items-center gap-0.5 border-b border-border bg-surface px-1.5">
        {[
          { label: 'Checklist', icon: CheckSquare2, prefix: '- [ ] ' },
          { label: 'Bulleted list', icon: List, prefix: '- ' },
          { label: 'Numbered list', icon: ListOrdered, prefix: '1. ' },
        ].map((item) => (
          <Button
            key={item.label}
            type="button"
            variant="ghost"
            className={`${iconButtonClass} size-7`}
            aria-label={item.label}
            title={item.label}
            onClick={() => insertLine(item.prefix)}
          >
            <item.icon size={14} />
          </Button>
        ))}
        <span className="ml-auto pr-1 text-[13px] text-muted-foreground">
          Markdown
        </span>
      </div>
      <Textarea
        ref={textarea}
        aria-label="Task description"
        className="min-h-24 resize-y rounded-none border-0 bg-transparent px-3 py-2.5 text-[16px] leading-6 shadow-none focus-visible:border-0 focus-visible:ring-0"
        placeholder="Add notes, - lists, 1. steps, or - [ ] todos"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          if (draft !== initial) void onChange(markdownToDoc(draft));
        }}
      />
      {draft.trim() && (
        <div className="border-t border-border bg-surface/40 px-3 py-2.5">
          <MarkdownView value={draft} />
        </div>
      )}
    </div>
  );
}
