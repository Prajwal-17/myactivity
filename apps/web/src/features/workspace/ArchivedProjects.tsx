import { useId, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import type { Project, Task } from '@myactivity/shared/domain';
import { Button } from '@/src/components/ui/button';
import {
  Archive,
  ArrowCounterClockwise,
  CircleIcon,
} from '@/src/components/ui/icons';
import { projectText } from '@/src/lib/project-colors';
import { useStore } from '@/src/store';
import { workspaceHref } from './routes';

export function ArchivedProjects({
  projects,
  tasks,
}: {
  projects: Project[];
  tasks: Task[];
}) {
  const archived = projects.filter((project) => project.archived);
  if (!archived.length) {
    return (
      <div className="mx-1.5 flex items-start gap-3 border-t border-border pt-5">
        <Archive
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-muted-foreground"
        />
        <div className="space-y-1">
          <p className="text-sm font-medium">No archived projects</p>
          <p className="text-sm leading-5 text-muted-foreground">
            Projects you archive from their page options will appear here.
          </p>
        </div>
      </div>
    );
  }

  const counts = new Map<string, number>();
  for (const { projectId } of tasks) {
    if (projectId !== null) {
      counts.set(projectId, (counts.get(projectId) ?? 0) + 1);
    }
  }
  return (
    <div className="mx-1.5">
      <p className="mb-2.5 text-xs font-medium tabular-nums text-muted-foreground">
        {archived.length} {archived.length === 1 ? 'project' : 'projects'}
      </p>
      <ul
        aria-label="Archived projects"
        className="divide-y divide-border border-y border-border"
      >
        {archived.map((project) => (
          <ArchivedProjectRow
            key={project.id}
            project={project}
            taskCount={counts.get(project.id) ?? 0}
          />
        ))}
      </ul>
    </div>
  );
}

function ArchivedProjectRow({
  project,
  taskCount,
}: {
  project: Project;
  taskCount: number;
}) {
  const countId = useId();
  const [restoring, setRestoring] = useState(false);

  async function restore(trigger: HTMLButtonElement) {
    const { projects, saveProject } = useStore.getState();
    const current = projects.find((item) => item.id === project.id);
    if (restoring || !current?.archived) return;

    const row = trigger.closest('li');
    const neighbor = row?.nextElementSibling ?? row?.previousElementSibling;
    const nextLink = neighbor?.querySelector('a');
    const heading = trigger.closest('main')?.querySelector('h1');
    setRestoring(true);
    const saved = await saveProject({ ...current, archived: false });
    if (!saved) {
      setRestoring(false);
      return;
    }
    toast.success('Project restored');
    requestAnimationFrame(() => {
      if (
        document.activeElement === trigger ||
        document.activeElement === document.body
      ) {
        (nextLink?.isConnected ? nextLink : heading)?.focus({
          preventScroll: true,
        });
      }
    });
  }

  return (
    <li className="flex min-h-16 items-center gap-2.5 py-1.5 sm:gap-4">
      <Link
        to={workspaceHref(`project:${project.id}`)}
        aria-label={project.name}
        aria-describedby={countId}
        className="-ms-2 flex min-h-12 min-w-0 flex-1 items-center gap-2.5 rounded-md px-2 py-1 text-foreground transition-colors duration-feedback hover:bg-task-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <CircleIcon
          aria-hidden="true"
          className={`size-4 shrink-0 ${projectText[project.color]}`}
        />
        <span className="min-w-0">
          <span className="block text-base leading-5 font-medium wrap-anywhere">
            {project.name}
          </span>
          <span
            id={countId}
            className="block text-xs leading-4 tabular-nums text-muted-foreground"
          >
            {taskCount} {taskCount === 1 ? 'task' : 'tasks'}
          </span>
        </span>
      </Link>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="gap-1.5 max-[760px]:h-11"
        aria-label={`Restore ${project.name}`}
        aria-disabled={restoring}
        onClick={(event) => void restore(event.currentTarget)}
      >
        <ArrowCounterClockwise aria-hidden="true" className="size-3.5" />
        {restoring ? 'Restoring…' : 'Restore'}
      </Button>
    </li>
  );
}
