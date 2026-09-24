import { dateObject, dayKey, shiftDay } from '@/src/lib/dates';
import type { Task } from '@/src/types';
import type { HierarchyTarget } from '@/src/lib/task-hierarchy';
import { useDroppable } from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { DatePicker } from './DatePicker';
import { TaskComposer } from './TaskComposer';
import { TaskRow } from './TaskRow';
import { Button } from './ui/button';

function DateColumn({
  date,
  tasks,
  onEdit,
  onComplete,
  draggable,
  dropHint,
}: {
  date: string;
  tasks: Task[];
  onEdit: (task: Task) => void;
  onComplete: (task: Task) => Promise<void>;
  draggable: boolean;
  dropHint?: HierarchyTarget | null;
}) {
  const [adding, setAdding] = useState(false);
  const { setNodeRef, isOver } = useDroppable({
    id: `date:${date}`,
    data: { kind: 'date', date },
  });
  const today = dayKey();
  const tomorrow = shiftDay(today, 1);
  const label =
    date === today
      ? 'Today'
      : date === tomorrow
        ? 'Tomorrow'
        : dateObject(date).toLocaleDateString(undefined, { weekday: 'long' });
  const fullDate = dateObject(date).toLocaleDateString(undefined, {
    dateStyle: 'full',
  });

  return (
    <section
      ref={setNodeRef}
      className={`upcoming-column min-h-[280px] w-[300px] shrink-0 rounded-lg pb-3 transition-colors min-[1500px]:w-[320px] max-[760px]:w-[calc(100vw-32px)] motion-reduce:transition-none ${isOver ? 'bg-accent/50' : ''}`}
      aria-label={`${fullDate} tasks`}
    >
      <h2 className="flex items-baseline gap-2 pb-4 text-base font-semibold text-foreground">
        <span>
          {dateObject(date).toLocaleDateString(undefined, {
            day: 'numeric',
            month: 'short',
          })}{' '}
          · {label}
        </span>
        <span className="text-xs font-normal tabular-nums text-muted-foreground">
          {tasks.length}
        </span>
      </h2>
      <SortableContext
        items={tasks.map((task) => task.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="space-y-2">
          <AnimatePresence initial={false}>
            {tasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                onEdit={() => onEdit(task)}
                onComplete={() => onComplete(task)}
                draggable={draggable}
                dropHint={dropHint}
                board
                className="rounded-xl border border-border bg-card px-3 shadow-sm [&_.task-row]:min-h-0 [&_.task-row]:gap-2 [&_.task-row]:border-0 [&_.task-row]:py-2 [&_.task-heading]:flex-wrap [&_.task-heading]:gap-x-2 [&_.task-heading]:min-h-0 [&_.task-main]:min-h-6 [&_.task-main]:flex-none [&_.task-main]:max-w-[calc(100%-36px)] [&_.task-meta]:ml-0 [&_.task-meta]:min-h-5 [&_.task-meta]:w-full [&_.task-meta]:max-w-none [&_.task-meta]:flex-row [&_.task-meta]:items-center [&_.task-meta]:justify-start [&_.task-meta]:gap-3 [&_.task-meta]:pl-0 [&_.task-meta]:leading-5 [&_.project-tag]:leading-5 [&_.task-name]:whitespace-normal [&_.task-name]:text-[15px] [&_.task-date]:hidden"
              />
            ))}
          </AnimatePresence>
        </div>
      </SortableContext>
      {adding ? (
        <div className="mt-3">
          <TaskComposer onClose={() => setAdding(false)} defaultDate={date} />
        </div>
      ) : (
        <Button
          variant="ghost"
          className="mt-3 h-9 w-full justify-start gap-2 px-2 text-sm font-normal text-muted-foreground hover:text-[var(--primary-text)]"
          onClick={() => setAdding(true)}
          aria-label={`Add task for ${fullDate}`}
        >
          <Plus className="size-4 text-[var(--primary-text)]" />
          Add task
        </Button>
      )}
    </section>
  );
}

export function Upcoming({
  selected,
  onSelect,
  tasks,
  onEdit,
  onComplete,
  draggable,
  dropHint,
}: {
  selected: string;
  onSelect: (date: string) => void;
  tasks: Task[];
  onEdit: (task: Task) => void;
  onComplete: (task: Task) => Promise<void>;
  draggable: boolean;
  dropHint?: HierarchyTarget | null;
}) {
  const boardRef = useRef<HTMLDivElement>(null);
  const dates = Array.from({ length: 7 }, (_, index) =>
    shiftDay(selected, index),
  );
  useEffect(() => {
    boardRef.current?.scrollTo({ left: 0 });
  }, [selected]);
  return (
    <section
      className="upcoming-calendar mt-4 min-w-0"
      aria-label="Upcoming schedule"
    >
      <div className="flex h-8 items-center justify-between gap-2">
        <DatePicker
          value={selected}
          onChange={onSelect}
          label="Jump to date"
          heading
          clearable={false}
        />
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-xs text-muted-foreground"
            onClick={() => onSelect(dayKey())}
          >
            Today
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label="Previous dates"
            onClick={() => onSelect(shiftDay(selected, -7))}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label="Next dates"
            onClick={() => onSelect(shiftDay(selected, 7))}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>
      <div
        ref={boardRef}
        className="upcoming-board mt-4 flex snap-x snap-mandatory gap-4 overflow-x-auto border-t border-border pb-5 pt-5 [scrollbar-width:thin] [&>*]:snap-start max-[760px]:gap-3"
      >
        {dates.map((date) => (
          <DateColumn
            key={date}
            date={date}
            tasks={tasks.filter((task) => !task.done && task.date === date)}
            onEdit={onEdit}
            onComplete={onComplete}
            draggable={draggable}
            dropHint={dropHint}
          />
        ))}
      </div>
    </section>
  );
}
