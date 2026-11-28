import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import type { HierarchyTarget } from '@myactivity/shared/domain/task-hierarchy';
import type { Task } from '@myactivity/shared/domain';
import { TaskRow } from './TaskRow';

export function ProjectTaskList({
  tasks,
  onEdit,
  onComplete,
  draggable,
  dropHint,
  subtasksExpanded,
  hideTaskDate,
  hideProject,
  today,
}: {
  tasks: Task[];
  onEdit: (task: Task) => void;
  onComplete: (task: Task) => Promise<void>;
  draggable: boolean;
  dropHint?: HierarchyTarget | null;
  subtasksExpanded?: boolean;
  hideTaskDate?: boolean;
  hideProject?: boolean;
  today?: boolean;
}) {
  return (
    <SortableContext
      items={tasks.map((task) => task.id)}
      strategy={verticalListSortingStrategy}
    >
      <div className="task-list">
        {tasks.map((task) => (
          <TaskRow
            key={`${task.id}:${subtasksExpanded ?? 'local'}`}
            task={task}
            planner
            compact
            onEdit={onEdit}
            onComplete={onComplete}
            draggable={draggable}
            dropHint={dropHint}
            subtasksExpanded={subtasksExpanded}
            hideProject={hideProject}
            hideDate={hideTaskDate}
            today={today}
          />
        ))}
      </div>
    </SortableContext>
  );
}
