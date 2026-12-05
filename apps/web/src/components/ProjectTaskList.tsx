import { useState, type ReactNode } from 'react';
import type { HierarchyTarget } from '@myactivity/shared/domain/task-hierarchy';
import type { Task } from '@myactivity/shared/domain';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { TaskRow } from './TaskRow';
import type { RowMenuActions } from './ui/row-context-menu';

export type TaskListProps = {
  tasks: Task[];
  completingIds?: Readonly<Record<string, unknown>>;
  selectedSubtask?: { taskId: string; id: string };
  selection?: {
    active: boolean;
    ids: ReadonlySet<string>;
    toggle: (id: string, extend?: boolean) => void;
    actions: RowMenuActions;
  };
  onEdit: (task: Task, animate?: boolean) => void;
  onComplete: (task: Task) => Promise<void>;
  draggable: boolean;
  dropHint?: HierarchyTarget | null;
  subtasksExpanded: boolean;
  hideDate?: boolean;
  hideTodayIndicator?: boolean;
  showCompletionDate?: boolean;
  hideCompletedSubtasks: boolean;
  hideProject?: boolean;
  editor?: { id: string; element: ReactNode };
};

export function ProjectTaskList({
  tasks,
  editor,
  selectedSubtask,
  selection,
  completingIds,
  ...rowProps
}: TaskListProps) {
  const nextIds = tasks
    .filter((task) => task.id !== editor?.id)
    .map((task) => task.id);
  // Keep the sortable context stable when only task details or selection change.
  const [ids, setIds] = useState(nextIds);
  if (
    ids.length !== nextIds.length ||
    nextIds.some((id, index) => id !== ids[index])
  )
    setIds(nextIds);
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
              completionFeedback={Boolean(completingIds?.[task.id])}
              selecting={selection?.active}
              selected={selection?.ids.has(task.id)}
              onSelectTask={selection?.toggle}
              selectionActions={
                selection?.active && selection.ids.has(task.id)
                  ? selection.actions
                  : undefined
              }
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
