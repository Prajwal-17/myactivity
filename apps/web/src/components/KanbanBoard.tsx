import type { Task } from '@myactivity/shared/domain';
import type { HierarchyTarget } from '@myactivity/shared/domain/task-hierarchy';
import { useDroppable } from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { TaskRow } from './TaskRow';
import { Button } from './ui/button';
function Column({
  id,
  title,
  tasks,
  onEdit,
  onComplete,
  dropHint,
  hideCompletedSubtasks,
  today,
}: {
  id: string;
  title: string;
  tasks: Task[];
  onEdit: (t: Task) => void;
  onComplete: (t: Task) => Promise<void>;
  dropHint?: HierarchyTarget | null;
  hideCompletedSubtasks: boolean;
  today: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `board:${id}`,
    data: { kind: 'board', status: id },
  });
  const [limit, setLimit] = useState(20);
  const selectIds = useShallow((rows: Task[]) =>
    rows.slice(0, limit).map((task) => task.id),
  );
  const ids = selectIds(tasks);
  return (
    <section
      ref={setNodeRef}
      className={`board-column min-h-[280px] rounded-lg border border-border bg-muted/30 p-2.5 transition-colors [&.drag-over]:bg-accent [&_>_h2]:mb-3 [&_>_h2]:flex [&_>_h2]:items-center [&_>_h2]:gap-2 [&_>_h2]:border-b [&_>_h2]:border-border [&_>_h2]:px-1 [&_>_h2]:pb-3 [&_>_h2]:text-[13px] [&_>_h2]:font-medium [&_>_h2_span]:text-muted-foreground [&_>_h2_span]:tabular-nums [&_.sortable-task]:mb-1 [&_.sortable-task]:rounded-md [&_.sortable-task]:bg-card [&_.sortable-task]:px-2 [&_.task-row]:grid-cols-[18px_minmax(0,_1fr)_24px] [&_.task-row]:gap-2 [&_.task-row]:border-0 [&_.task-row]:py-2 [&_.task-heading]:flex-wrap [&_.task-heading]:gap-x-2 [&_.task-main]:min-h-6 [&_.task-main]:flex-none [&_.task-main]:max-w-[calc(100%-36px)] [&_.task-name]:whitespace-normal [&_.task-meta]:ml-0 [&_.task-meta]:min-h-5 [&_.task-meta]:w-full [&_.task-meta]:max-w-none [&_.task-meta]:flex-row [&_.task-meta]:items-center [&_.task-meta]:justify-start [&_.task-meta]:gap-3 [&_.task-meta]:pl-0 [&_.project-tag]:leading-5 max-[760px]:[flex:0_0_84%] max-[760px]:[scroll-snap-align:center] max-[760px]:min-w-0 max-[760px]:min-h-[360px] motion-reduce:transition-none ${isOver ? 'drag-over' : ''}`}
    >
      <h2>
        {title}
        <span>{tasks.length}</span>
      </h2>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {tasks.slice(0, limit).map((t) => (
          <TaskRow
            key={t.id}
            task={t}
            onEdit={onEdit}
            onComplete={onComplete}
            draggable
            dropHint={dropHint}
            board
            today={today}
            hideDate={today}
            hideCompletedSubtasks={hideCompletedSubtasks}
          />
        ))}
      </SortableContext>
      {!tasks.length && (
        <p className="board-empty text-[12px] text-muted-foreground [text-align:center] p-[26px_0]">
          Drop a task here
        </p>
      )}
      {tasks.length > limit && (
        <Button variant="ghost" onClick={() => setLimit(limit + 20)}>
          Show more
        </Button>
      )}
    </section>
  );
}
export function KanbanBoard({
  tasks,
  onEdit,
  onComplete,
  dropHint,
  hideCompletedSubtasks,
  today = false,
}: {
  tasks: Task[];
  onEdit: (t: Task) => void;
  onComplete: (t: Task) => Promise<void>;
  dropHint?: HierarchyTarget | null;
  hideCompletedSubtasks: boolean;
  today?: boolean;
}) {
  return (
    <div className="kanban-board grid grid-cols-2 gap-[14px] mt-[26px] max-[760px]:flex max-[760px]:[overflow-x:auto] max-[760px]:[scroll-snap-type:x_mandatory] max-[760px]:m-[0_-16px] max-[760px]:p-[4px_16px_18px] max-[760px]:gap-[12px]">
      {[
        { id: 'todo', title: 'To do' },
        { id: 'done', title: 'Done' },
      ].map((c) => (
        <Column
          key={c.id}
          {...c}
          tasks={tasks.filter((t) => (c.id === 'done' ? t.done : !t.done))}
          onEdit={onEdit}
          onComplete={onComplete}
          dropHint={dropHint}
          hideCompletedSubtasks={hideCompletedSubtasks}
          today={today}
        />
      ))}
    </div>
  );
}
