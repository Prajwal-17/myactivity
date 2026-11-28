import { Hash, Inbox } from '@/src/components/ui/icons';
import { Badge } from '@/src/components/ui/badge';
import { projectText } from '@/src/lib/project-colors';
import type { HierarchyTarget } from '@myactivity/shared/domain/task-hierarchy';
import type { Project, Task } from '@myactivity/shared/domain';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { TaskDestination } from './TaskDestination';
import { TaskRow } from './TaskRow';
import { useShallow } from 'zustand/react/shallow';

type TaskListProps = {
  tasks: Task[];
  date?: string;
  projects: Project[];
  grouped: boolean;
  /** Dated lists read all-day first, then timed, inside one drag context. */
  splitByTime?: boolean;
  onEdit: (task: Task) => void;
  onComplete: (task: Task) => Promise<void>;
  draggable: boolean;
  dropHint?: HierarchyTarget | null;
  subtasksExpanded?: boolean;
  hideTaskDate?: boolean;
  hideCompletedSubtasks?: boolean;
  hideProject?: boolean;
  today?: boolean;
};

const listHeaderClass =
  'list-header flex items-center justify-between pb-2 text-muted-foreground [&_h2]:flex [&_h2]:items-center [&_h2]:gap-2 [&_h2]:text-[12px] [&_h2]:font-medium';

function ListHeader({
  label,
  count,
  className = '',
}: {
  label: string;
  count: number;
  className?: string;
}) {
  return (
    <div className={`${listHeaderClass} ${className}`}>
      <h2>
        {label}
        <Badge
          variant="secondary"
          className="count-badge text-[10px] h-[19px] min-w-[19px] p-[0_5px] rounded-[5px] bg-secondary text-muted-foreground"
        >
          {count}
        </Badge>
      </h2>
    </div>
  );
}

function Rows({
  tasks,
  splitByTime = false,
  hideProject,
  onEdit,
  onComplete,
  draggable,
  dropHint,
  subtasksExpanded,
  hideTaskDate,
  hideCompletedSubtasks,
  today,
}: Omit<TaskListProps, 'projects' | 'grouped'> & { hideProject: boolean }) {
  const selectIds = useShallow((rows: Task[]) => rows.map((task) => task.id));
  const ids = selectIds(tasks);
  const renderRow = (task: Task) => (
    <TaskRow
      key={`${task.id}:${subtasksExpanded ?? 'local'}`}
      task={task}
      onEdit={onEdit}
      onComplete={onComplete}
      draggable={draggable}
      dropHint={dropHint}
      subtasksExpanded={subtasksExpanded}
      hideProject={hideProject}
      hideDate={hideTaskDate}
      hideCompletedSubtasks={hideCompletedSubtasks}
      today={today}
    />
  );
  return (
    <SortableContext items={ids} strategy={verticalListSortingStrategy}>
      {splitByTime ? (
        (() => {
          // One drag context over the whole dated list; the split is only
          // where the headers sit, so cross-section drops stay exact.
          const allDay = tasks.filter((task) => !task.time);
          const timed = tasks.filter((task) => task.time);
          return (
            <>
              {allDay.length > 0 && (
                <>
                  <ListHeader
                    label="All day"
                    count={allDay.length}
                    className="mt-4"
                  />
                  <div className="task-list">
                    {allDay.map((task) => renderRow(task))}
                  </div>
                </>
              )}
              {timed.length > 0 && (
                <ListHeader
                  label={allDay.length > 0 ? 'Timed' : 'To do'}
                  count={timed.length}
                  className={allDay.length > 0 ? 'mt-6' : 'mt-4'}
                />
              )}
              <div className="task-list">
                {timed.map((task) => renderRow(task))}
              </div>
            </>
          );
        })()
      ) : (
        <div className="task-list">{tasks.map((task) => renderRow(task))}</div>
      )}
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
      {groups.map(([projectId, tasks]) => {
        const project = props.projects.find((item) => item.id === projectId);
        const label = project?.name ?? 'Inbox';
        const color = project
          ? projectText[project.color as keyof typeof projectText]
          : 'text-muted-foreground';
        const Icon = project ? Hash : Inbox;
        return (
          <TaskDestination
            key={projectId ?? 'someday'}
            id={`list-${props.date ?? 'all'}-${projectId ?? 'someday'}`}
            date={props.date}
            projectId={projectId}
            className="project-task-group"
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
        );
      })}
    </div>
  );
}
