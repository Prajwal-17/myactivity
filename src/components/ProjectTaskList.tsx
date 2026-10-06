import { Badge } from '@/src/components/ui/badge';
import { Hash, Inbox } from '@/src/components/ui/icons';
import { projectText } from '@/src/lib/project-colors';
import type { HierarchyTarget } from '@/src/lib/task-hierarchy';
import type { Project, Task } from '@/src/types';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { TaskDestination } from './TaskDestination';
import { TaskRow } from './TaskRow';

type TaskListProps = {
  tasks: Task[];
  projects: Project[];
  grouped: boolean;
  onEdit: (task: Task) => void;
  onComplete: (task: Task) => Promise<void>;
  draggable: boolean;
  dropHint?: HierarchyTarget | null;
  subtasksExpanded?: boolean;
  hideTaskDate?: boolean;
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
          />
        ))}
      </div>
    </SortableContext>
  );
}

export function ProjectTaskList(props: TaskListProps) {
  if (!props.grouped) return <Rows {...props} hideProject={false} />;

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
    <div className="project-task-groups space-y-6">
      {groups.map(([projectId, tasks]) => {
        const project = props.projects.find((item) => item.id === projectId);
        const label = project?.name ?? 'Someday';
        const color = project
          ? projectText[project.color as keyof typeof projectText]
          : 'text-muted-foreground';
        const Icon = project ? Hash : Inbox;
        return (
          <TaskDestination
            key={projectId ?? 'someday'}
            id={`list-${projectId ?? 'someday'}`}
            projectId={projectId}
            className="project-task-group"
          >
            <section aria-label={`${label} tasks`}>
              <header className="flex min-h-8 items-center gap-2 border-b border-border px-1 pb-1.5 text-[12px] font-medium text-muted-foreground">
                <Icon className={`size-3.5 ${color}`} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-foreground">
                  {label}
                </span>
                <Badge
                  variant="secondary"
                  className="h-[19px] min-w-[19px] rounded-[5px] bg-secondary px-1.5 text-[10px] tabular-nums text-muted-foreground"
                >
                  {tasks.length}
                </Badge>
              </header>
              <Rows {...props} tasks={tasks} hideProject />
            </section>
          </TaskDestination>
        );
      })}
    </div>
  );
}
