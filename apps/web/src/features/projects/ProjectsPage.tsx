import { Link, useRouterState } from '@tanstack/react-router';
import { useState } from 'react';
import { useStore } from '@/src/store';
import {
  ArrowCounterClockwise,
  ChevronRight,
  Folder,
  Plus,
} from '@/src/components/ui/icons';
import { Button } from '@/src/components/ui/button';
import { ProjectEditor } from '@/src/components/ProjectEditor';
import { projectFill } from '@/src/lib/project-colors';
import { toast } from 'sonner';

export function ProjectsPage() {
  const archived = useRouterState({
    select: (state) =>
      new URLSearchParams(state.location.searchStr).get('view') === 'archived',
  });
  const [creating, setCreating] = useState(false);
  return (
    <>
      <main className="planner-page mx-auto flex flex-col">
        <header className="mb-6 flex items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <Folder className="size-5 text-primary-text" /> Projects
          </h1>
          {!archived && (
            <Button onClick={() => setCreating(true)}>
              <Plus size={16} /> New project
            </Button>
          )}
        </header>
        <nav
          aria-label="Project status"
          className="mb-4 flex gap-2 border-b border-border pb-2"
        >
          <Button asChild variant={archived ? 'ghost' : 'secondary'}>
            <Link to="/projects" aria-current={archived ? undefined : 'page'}>
              Active
            </Link>
          </Button>
          <Button asChild variant={archived ? 'secondary' : 'ghost'}>
            <Link
              to="/projects"
              search={{ view: 'archived' }}
              aria-current={archived ? 'page' : undefined}
            >
              Archived
            </Link>
          </Button>
        </nav>
        <ProjectRows key={String(archived)} archived={archived} />
      </main>
      <ProjectEditor
        key={creating ? 'new-project' : 'closed'}
        project={creating ? {} : null}
        onClose={() => setCreating(false)}
      />
    </>
  );
}

function ProjectRows({ archived }: { archived: boolean }) {
  const { projects, tasks, saveProject } = useStore();
  const [limit, setLimit] = useState(24);
  const rows = projects.filter(
    (project) => Boolean(project.archived) === archived,
  );
  if (!rows.length)
    return (
      <p className="py-6 text-sm text-muted-foreground">
        {archived ? 'No archived projects' : 'No projects yet'}
      </p>
    );
  return (
    <>
      <ul className="divide-y divide-border">
        {rows.slice(0, limit).map((project) => {
          const count = tasks.filter(
            (task) => task.projectId === project.id && !task.done,
          ).length;
          return (
            <li key={project.id} className="flex items-center gap-2">
              <Link
                to="/projects/$projectId"
                params={{ projectId: project.id }}
                className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-md px-2 py-3 text-sm hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span
                  aria-hidden="true"
                  className={`size-2.5 shrink-0 rounded-full ${projectFill[project.color]}`}
                />
                <span className="min-w-0 flex-1 break-words">
                  {project.name}
                </span>
                {count > 0 && (
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {count}
                  </span>
                )}
                <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
              </Link>
              {archived && (
                <Button
                  variant="ghost"
                  aria-label={`Restore ${project.name}`}
                  onClick={async () => {
                    if (await saveProject({ ...project, archived: false }))
                      toast.success('Project restored');
                  }}
                >
                  <ArrowCounterClockwise size={16} /> Restore
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {rows.length > limit && (
        <Button
          variant="ghost"
          className="mt-4 self-start"
          onClick={() => setLimit((count) => count + 24)}
        >
          Show more projects
        </Button>
      )}
    </>
  );
}
