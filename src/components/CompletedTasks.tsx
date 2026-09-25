import type { Task } from '@/src/types';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from '@/src/components/ui/icons';
import { useState } from 'react';
import { TaskRow } from './TaskRow';
import { Button } from './ui/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from './ui/collapsible';
export function CompletedTasks({
  tasks,
  onEdit,
  onComplete,
  subtasksExpanded,
}: {
  tasks: Task[];
  onEdit: (task: Task) => void;
  onComplete: (task: Task) => Promise<void>;
  subtasksExpanded?: boolean;
}) {
  const [page, setPage] = useState(0);
  if (!tasks.length) return null;
  const pages = Math.max(1, Math.ceil(tasks.length / 20));
  const current = Math.min(page, pages - 1);
  return (
    <Collapsible className="completed-in-list mt-[20px]">
      <CollapsibleTrigger asChild>
        <Button
          variant="ghost"
          className="completed-toggle h-[34px] p-[0] gap-[8px] text-muted-foreground text-[13px] font-[450] [&_svg]:[transition:transform_150ms_ease] [&[data-state=closed]_svg]:[transform:rotate(-90deg)]"
        >
          <ChevronDown size={15} />
          Completed <span>{tasks.length}</span>
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="mt-2 border-t border-border" />
        {tasks.slice(current * 20, current * 20 + 20).map((t) => (
          <TaskRow
            key={`${t.id}:${subtasksExpanded ?? 'local'}`}
            task={t}
            onEdit={() => onEdit(t)}
            onComplete={() => onComplete(t)}
            draggable={false}
            subtasksExpanded={subtasksExpanded}
          />
        ))}
        {pages > 1 && (
          <div className="history-pages text-muted-foreground text-[12px] flex items-center [justify-content:flex-end] gap-[12px] m-[12px_0]">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Newer completed tasks"
              disabled={!current}
              onClick={() => setPage(current - 1)}
            >
              <ChevronLeft size={16} />
            </Button>
            <span>
              {current + 1} / {pages}
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Older completed tasks"
              disabled={current === pages - 1}
              onClick={() => setPage(current + 1)}
            >
              <ChevronRight size={16} />
            </Button>
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}
