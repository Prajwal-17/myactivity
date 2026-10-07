import { projectText } from '@/src/lib/project-colors';
import type { Project, Task } from '@/src/types';
import {
  ArrowLeft,
  ChevronRight,
  SquareCheck,
  Hash,
  Inbox,
  Search,
} from '@/src/components/ui/icons';
import { useEffect, useRef } from 'react';
import { ThemeControl } from './ThemeControl';
import { Button } from './ui/button';
import { Input } from './ui/input';

export function MobileSearchScreen({
  query,
  onQueryChange,
  tasks,
  projects,
  onBack,
  onOpenTask,
}: {
  query: string;
  onQueryChange: (query: string) => void;
  tasks: Task[];
  projects: Project[];
  onBack: () => void;
  onOpenTask: (task: Task) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    <section
      className="mobile-search-screen flex min-h-[calc(100dvh-112px)] flex-col pb-6"
      aria-labelledby="mobile-search-title"
    >
      <div className="flex items-center gap-3 pb-6 pt-1">
        <Button
          variant="ghost"
          size="icon"
          className="-ml-2 size-10 shrink-0 text-muted-foreground"
          aria-label="Back to tasks"
          onClick={onBack}
        >
          <ArrowLeft className="size-5" />
        </Button>
        <h1
          id="mobile-search-title"
          className="text-[25px] font-semibold tracking-[-0.5px]"
        >
          Search
        </h1>
        <div className="ml-auto">
          <ThemeControl />
        </div>
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          ref={inputRef}
          type="search"
          aria-label="Search tasks"
          placeholder="Search tasks, notes, or projects…"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          className="h-12 rounded-xl border-border bg-card pl-10 pr-3 text-base placeholder:text-muted-foreground"
        />
      </div>

      <div className="mt-7 min-w-0">
        <h2 className="pb-3 text-[13px] font-medium text-muted-foreground">
          {query ? 'Matching tasks' : 'Recent tasks'}
        </h2>
        {tasks.length > 0 ? (
          <div className="divide-y divide-border border-t border-border">
            {tasks.map((task) => {
              const project = projects.find(
                (item) => item.id === task.projectId,
              );
              return (
                <Button
                  key={task.id}
                  variant="ghost"
                  className="flex h-auto min-h-[66px] w-full items-center gap-3 rounded-none px-1 py-3 text-left hover:bg-accent"
                  onClick={() => onOpenTask(task)}
                >
                  {task.done ? (
                    <SquareCheck
                      className="size-[18px] shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  ) : (
                    <span
                      className="size-[18px] shrink-0 rounded-[4px] border border-[var(--control-border)]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium text-foreground">
                      {task.title}
                    </span>
                    <span className="mt-1 flex items-center gap-1 text-[12px] text-muted-foreground">
                      {project ? (
                        <Hash
                          className={`size-3 ${projectText[project.color as keyof typeof projectText] || ''}`}
                          aria-hidden="true"
                        />
                      ) : (
                        <Inbox className="size-3" aria-hidden="true" />
                      )}
                      {project?.name || 'Someday'}
                      {task.done ? ' · Completed' : ''}
                    </span>
                  </span>
                  <ChevronRight
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </Button>
              );
            })}
          </div>
        ) : (
          <p className="border-t border-border py-8 text-sm leading-relaxed text-muted-foreground">
            {query
              ? `No tasks match “${query}”. Try another word.`
              : 'Add a task and you’ll be able to find it here.'}
          </p>
        )}
      </div>
    </section>
  );
}
