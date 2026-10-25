import { createContext, useContext } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/src/lib/utils';
import { Checkbox } from './ui/checkbox';
import { rehypeSearchHighlights } from './SearchHighlight';
const TaskLine = createContext(0);
function MarkdownTaskCheckbox({
  checked,
  disabled,
  onToggleTask,
}: {
  checked: boolean;
  disabled: boolean;
  onToggleTask: (line: number) => void;
}) {
  const line = useContext(TaskLine);
  return (
    <Checkbox
      checked={checked}
      disabled={disabled || !line}
      onCheckedChange={() => onToggleTask(line)}
      className="mr-2 inline-flex size-[18px] align-[-4px]"
      aria-label={checked ? 'Mark todo open' : 'Mark todo done'}
    />
  );
}
export { toggleMarkdownTask } from '@myactivity/shared/domain/markdown';
export function MarkdownPreview({
  text,
  onToggleTask,
  disabled = false,
  highlightWords,
}: {
  text: string;
  disabled?: boolean;
  highlightWords?: readonly string[];
  onToggleTask: (index: number) => void;
}) {
  return (
    <ReactMarkdown
      skipHtml
      remarkPlugins={[remarkGfm]}
      rehypePlugins={
        highlightWords?.length
          ? [rehypeSearchHighlights(highlightWords)]
          : undefined
      }
      components={{
        a: ({ children, ...props }) => (
          <a
            {...props}
            className="font-[550] text-primary-text underline-offset-[3px] decoration-primary-text/45 hover:decoration-primary-text"
            target="_blank"
            rel="noreferrer"
          >
            {children}
          </a>
        ),
        h1: ({ children, className, ...props }) => (
          <h1
            className={cn(
              'mt-[1.5em] mb-[0.45em] text-[22px] leading-tight font-bold tracking-[-0.02em] text-foreground [text-wrap:balance]',
              className,
            )}
            {...props}
          >
            {children}
          </h1>
        ),
        h2: ({ children, className, ...props }) => (
          <h2
            className={cn(
              'mt-[1.5em] mb-[0.45em] text-[18px] leading-tight font-semibold tracking-[-0.02em] text-foreground [text-wrap:balance]',
              className,
            )}
            {...props}
          >
            {children}
          </h2>
        ),
        h3: ({ children, className, ...props }) => (
          <h3
            className={cn(
              'mt-[1.35em] mb-[0.4em] text-base font-semibold tracking-[-0.02em] text-foreground [text-wrap:balance]',
              className,
            )}
            {...props}
          >
            {children}
          </h3>
        ),
        h4: ({ children, className, ...props }) => (
          <h4
            className={cn(
              'mt-[1.35em] mb-[0.4em] text-base font-semibold tracking-[-0.02em] text-foreground [text-wrap:balance]',
              className,
            )}
            {...props}
          >
            {children}
          </h4>
        ),
        p: ({ className, ...props }) => (
          <p className={cn('my-[0.65em]', className)} {...props} />
        ),
        ul: ({ className, ...props }) => (
          <ul
            className={cn(
              'my-[0.65em] list-disc pl-[1.35rem] [&.contains-task-list]:list-none [&.contains-task-list]:pl-1',
              className,
            )}
            {...props}
          />
        ),
        ol: ({ className, ...props }) => (
          <ol
            className={cn(
              'my-[0.65em] list-decimal pl-[1.35rem] [&.contains-task-list]:list-none [&.contains-task-list]:pl-1',
              className,
            )}
            {...props}
          />
        ),
        li: ({ className, node, ...props }) => (
          <TaskLine.Provider value={node?.position?.start.line ?? 0}>
            <li
              className={cn(
                '[&.task-list-item]:my-[0.42em] [&.task-list-item]:list-none [&:has(>[data-state=checked])]:text-muted-foreground [&:has(>[data-state=checked])]:line-through [&:has(>[data-state=checked])]:decoration-muted-foreground/60',
                className,
              )}
              {...props}
            />
          </TaskLine.Provider>
        ),
        blockquote: ({ className, ...props }) => (
          <blockquote
            className={cn(
              'my-[0.65em] border-l border-primary-text pl-[0.9rem] text-muted-foreground',
              className,
            )}
            {...props}
          />
        ),
        code: ({ className, ...props }) => (
          <code
            className={cn(
              'rounded bg-secondary px-[0.35em] py-[0.12em] text-[0.92em] [pre_&]:rounded-none [pre_&]:bg-transparent [pre_&]:p-0',
              className,
            )}
            {...props}
          />
        ),
        pre: ({ className, ...props }) => (
          <pre
            className={cn(
              'my-[0.65em] overflow-x-auto rounded-lg bg-secondary p-3',
              className,
            )}
            {...props}
          />
        ),
        hr: ({ className, ...props }) => (
          <hr
            className={cn('my-7 border-0 border-t border-border', className)}
            {...props}
          />
        ),
        table: ({ className, ...props }) => (
          <table
            className={cn(
              'my-[0.9em] w-full border-collapse text-[0.86em] leading-[1.6]',
              className,
            )}
            {...props}
          />
        ),
        th: ({ className, ...props }) => (
          <th
            className={cn(
              'border border-border bg-secondary px-[0.8em] py-[0.5em] text-left align-top font-semibold',
              className,
            )}
            {...props}
          />
        ),
        td: ({ className, ...props }) => (
          <td
            className={cn(
              'border border-border px-[0.8em] py-[0.5em] text-left align-top',
              className,
            )}
            {...props}
          />
        ),
        tr: ({ className, ...props }) => (
          <tr
            className={cn('[&:nth-child(even)_td]:bg-secondary/45', className)}
            {...props}
          />
        ),
        input: ({ type, checked, ...props }) => {
          if (type !== 'checkbox') return <input type={type} {...props} />;
          return (
            <MarkdownTaskCheckbox
              checked={checked ?? false}
              disabled={disabled}
              onToggleTask={onToggleTask}
            />
          );
        },
      }}
    >
      {text}
    </ReactMarkdown>
  );
}
