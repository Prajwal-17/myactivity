'use client';
import { taskLinks } from '@/lib/task-links';

export function TaskText({ text }: { text: string }) {
  return taskLinks(text).map((part, i) =>
    part.href ? (
      <a
        key={i}
        href={part.href}
        target="_blank"
        rel="noopener noreferrer"
        className="task-link"
        title="Ctrl-click or ⌘-click to open in a new tab"
        onMouseDown={(event) => {
          if (event.ctrlKey || event.metaKey) event.stopPropagation();
        }}
        onKeyDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          // Keyboard activation follows the link. An ordinary pointer click edits the task.
          if (event.ctrlKey || event.metaKey || event.detail === 0)
            event.stopPropagation();
          else event.preventDefault();
        }}
      >
        {part.text}
      </a>
    ) : (
      <span key={i}>{part.text}</span>
    ),
  );
}
