import { Hash, Inbox } from '@/src/components/ui/icons';
import { projectText } from '@/src/lib/project-colors';
import type { HierarchyTarget } from '@/src/lib/task-hierarchy';
import type { Project, Task } from '@/src/types';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { Fragment } from 'react';
import { TaskDestination } from './TaskDestination';
import { TaskRow } from './TaskRow';
import { Separator } from './ui/separator';

type TaskListProps = {
  tasks: Task[];
  date?: string;
  projects: Project[];
  grouped: boolean;
  onEdit: (task: Task) => void;
  onComplete: (task: Task) => Promise<void>;
  draggable: boolean;
  dropHint?: HierarchyTarget | null;
  subtasksExpanded?: boolean;
  hideTaskDate?: boolean;
  hideCompletedSubtasks?: boolean;
  hideProject?: boolean;
};

function Rows({
  tasks,
  hideProject,
  onEdit,
  onComplete,
  draggable,
  dropHint,
  subtasksExpanded,
  hideTaskDate,
  hideCompletedSubtasks,
}: Omit<TaskListProps, 'projects' | 'grouped'> & { hideProject: boolean }) {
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
            onEdit={() => onEdit(task)}
            onComplete={() => onComplete(task)}
            draggable={draggable}
            dropHint={dropHint}
            subtasksExpanded={subtasksExpanded}
            hideProject={hideProject}
            hideDate={hideTaskDate}
            hideCompletedSubtasks={hideCompletedSubtasks}
          />
        ))}
      </div>
    </SortableContext>
  );
}

export function ProjectTaskList(props: TaskListProps) {
  if (!props.grouped)
    return <Rows {...props} hideProject={props.hideProject ?? false} />;

  const projectOrder = new Map(
    props.projects.map((project, index) => [project.id, index]),
  );
  const grouped = new Map<string | null, Task[]>();
  for (const task of props.tasks) {
    const list = grouped.get(task.projectId) ?? [];
    list.push(task);
    grouped.set(task.projectId, list);
  }
  const groups = [...grouped.entries()].sort(([left], [right]) => {
    if (left === null) return -1;
    if (right === null) return 1;
    return (
      (projectOrder.get(left) ?? Infinity) -
      (projectOrder.get(right) ?? Infinity)
    );
  });

  return (
    <div className="[&>:first-child_.project-task-group-header]:pt-0">
      {groups.map(([projectId, tasks], index) => {
        const project = props.projects.find((item) => item.id === projectId);
        const label = project?.name ?? 'Someday';
        const color = project
          ? projectText[project.color as keyof typeof projectText]
          : 'text-muted-foreground';
        const Icon = project ? Hash : Inbox;
        return (
          <Fragment key={projectId ?? 'someday'}>
            {index > 0 && <Separator className="bg-border/60" />}
            <TaskDestination
              id={`list-${props.date ?? 'all'}-${projectId ?? 'someday'}`}
              date={props.date}
              projectId={projectId}
              className="project-task-group [&_.task-list_>:last-child_.task-row]:border-b-transparent"
            >
              <section aria-label={`${label} tasks`}>
                <header className="project-task-group-header flex items-center gap-1.5 px-1 pb-1 pt-3 text-[12px] tracking-normal text-muted-foreground">
                  <Icon className={`size-3 ${color}`} aria-hidden="true" />
                  <span className="min-w-0 truncate font-medium text-foreground">
                    {label}
                  </span>
                </header>
                <div className="pl-2 max-[760px]:pl-2">
                  <Rows {...props} tasks={tasks} hideProject />
                </div>
              </section>
            </TaskDestination>
          </Fragment>
        );
      })}
    </div>
  );
}
