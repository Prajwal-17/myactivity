import type { ReactNode } from 'react';
import type { HierarchyTarget } from '@myactivity/shared/domain/task-hierarchy';
import type { Task } from '@myactivity/shared/domain';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { TaskRow } from './TaskRow';

export type TaskListProps = {
  tasks: Task[];
  selectedSubtask?: { taskId: string; id: string };
  onEdit: (task: Task) => void;
  onComplete: (task: Task) => Promise<void>;
  draggable: boolean;
  dropHint?: HierarchyTarget | null;
  subtasksExpanded: boolean;
  hideDate?: boolean;
  showCompletionDate?: boolean;
  hideCompletedSubtasks: boolean;
  hideProject?: boolean;
  editor?: { id: string; element: ReactNode };
};

export function ProjectTaskList({
  tasks,
  editor,
  selectedSubtask,
  ...rowProps
}: TaskListProps) {
  const ids = tasks
    .filter((task) => task.id !== editor?.id)
    .map((task) => task.id);
  return (
    <SortableContext items={ids} strategy={verticalListSortingStrategy}>
      <div className="task-list flex flex-col">
        {tasks.map((task) =>
          task.id === editor?.id ? (
            <div key={task.id}>{editor.element}</div>
          ) : (
            <TaskRow
              key={`${task.id}:${rowProps.subtasksExpanded}`}
              task={task}
              selectedSubtaskId={
                selectedSubtask?.taskId === task.id
                  ? selectedSubtask.id
                  : undefined
              }
              {...rowProps}
            />
          ),
        )}
      </div>
    </SortableContext>
  );
}
