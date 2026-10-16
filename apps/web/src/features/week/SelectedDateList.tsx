import { ProjectTaskList } from '@/src/components/ProjectTaskList';
import { TaskComposer } from '@/src/components/TaskComposer';
import { Button } from '@/src/components/ui/button';
import { Plus } from '@/src/components/ui/icons';
import {
  APP_TIME_ZONE,
  dateLabel,
  dateObject,
} from '@myactivity/shared/domain/dates';
import type { HierarchyTarget } from '@myactivity/shared/domain/task-hierarchy';
import type { Project, Task } from '@myactivity/shared/domain';
import { useDroppable } from '@dnd-kit/core';
import { useState } from 'react';

export function SelectedDateList({
  date,
  mobile,
  tasks,
  onEdit,
  onComplete,
  draggable,
  dropHint,
  subtasksExpanded,
  projects,
  hideCompleted,
}: {
  date: string;
  mobile: boolean;
  tasks: Task[];
  onEdit: (task: Task) => void;
  onComplete: (task: Task) => Promise<void>;
  draggable: boolean;
  dropHint?: HierarchyTarget | null;
  subtasksExpanded?: boolean;
  projects: Project[];
  hideCompleted: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const dayTasks = tasks.filter(
    (task) => task.date === date && (!hideCompleted || !task.done),
  );
  const { setNodeRef, isOver, active } = useDroppable({
    id: `date:${date}`,
    data: { kind: 'date', date },
  });
  const fullDate = dateObject(date).toLocaleDateString(undefined, {
    dateStyle: 'full',
    timeZone: APP_TIME_ZONE,
  });
  return (
    <section
      ref={setNodeRef}
      data-date={date}
      className={`upcoming-day-list mt-3 min-h-[180px] min-w-0 transition-colors motion-reduce:transition-none min-[761px]:mt-0 min-[761px]:[&_.project-task-group]:mb-5 min-[761px]:[&_.project-task-group-header]:pb-2 min-[761px]:[&_.project-task-group-header]:text-[13px] ${isOver ? 'bg-accent/35' : ''}`}
      aria-label={`${fullDate} tasks`}
    >
      {!mobile && adding && (
        <div className="mb-3">
          <TaskComposer
            onClose={() => setAdding(false)}
            defaultDate={date}
            continueAfterAdd
          />
        </div>
      )}
      <ProjectTaskList
        tasks={dayTasks}
        date={date}
        projects={projects}
        grouped
        onEdit={onEdit}
        onComplete={onComplete}
        draggable={draggable}
        dropHint={dropHint}
        subtasksExpanded={subtasksExpanded}
        hideTaskDate
        hideCompletedSubtasks={hideCompleted}
      />
      {!mobile && !adding && (
        <Button
          variant="ghost"
          className="mt-2 h-9 justify-start gap-2 px-2 text-sm font-normal text-muted-foreground hover:text-primary-text"
          onClick={() => setAdding(true)}
          aria-label={`Add task for ${fullDate}`}
        >
          <Plus className="size-4 text-primary-text" />
          Add task
        </Button>
      )}
      {!dayTasks.length && (!adding || mobile) && (
        <p className="py-8 text-center text-[13px] text-muted-foreground">
          {active
            ? 'Drop a task here'
            : `No tasks scheduled for ${dateLabel(date)}.`}
        </p>
      )}
    </section>
  );
}
