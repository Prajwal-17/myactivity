'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useStore } from '@/src/store';
import { Archive, Hash, Plus, ChevronRight } from '@/src/components/ui/icons';
import { Button } from '@/src/components/ui/button';
import { ProjectEditor } from '@/src/components/ProjectEditor';
import { ArchivedProjects } from '@/src/components/ArchivedProjects';
import { MobileNavigation } from '@/src/components/MobileNavigation';
import { AccountBoundary } from '../workspace/AccountBoundary';
import { useWorkspaceNavigation } from '../workspace/navigation';
import { workspaceHref } from '../workspace/routes';
import { projectText } from '@/src/lib/project-colors';

export function ProjectsPage() {
  const { projects, tasks } = useStore();
  const { navigate } = useWorkspaceNavigation();
  const [creating, setCreating] = useState(false);
  const [archived, setArchived] = useState(false);
  const active = projects.filter((project) => !project.archived);
  return (
    <AccountBoundary>
      <main className="mx-auto flex min-h-dvh max-w-[840px] flex-col px-5 pb-40 pt-6 sm:px-10">
        <header className="mb-6 flex items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Add project"
            onClick={() => setCreating(true)}
          >
            <Plus className="size-5" />
          </Button>
        </header>
        <nav aria-label="Projects" className="space-y-1">
          {active.map((project) => (
            <Link
              key={project.id}
              href={workspaceHref(`project:${project.id}`)}
              className="flex min-h-12 items-center gap-3 rounded-lg px-3 py-3 text-sm hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
            >
              <Hash
                className={`size-4 shrink-0 ${projectText[project.color]}`}
              />
              <span className="min-w-0 flex-1 break-words">{project.name}</span>
              <span className="text-xs tabular-nums text-muted-foreground">
                {tasks.filter(
                  (task) => task.projectId === project.id && !task.done,
                ).length || ''}
              </span>
              <ChevronRight className="size-3.5 text-muted-foreground" />
            </Link>
          ))}
        </nav>
        {!active.length && (
          <div className="py-12">
            <p className="mb-4 text-sm text-muted-foreground">
              Create a project to organize your tasks.
            </p>
            <Button onClick={() => setCreating(true)}>
              <Plus className="size-4" />
              Add project
            </Button>
          </div>
        )}
        <Button
          variant="ghost"
          className="mt-6 h-12 justify-start gap-3 border-t border-border px-3 text-sm font-normal text-muted-foreground"
          onClick={() => setArchived(true)}
        >
          <Archive className="size-4" />
          Archived projects
        </Button>
      </main>
      <MobileNavigation hideAdd onAdd={() => {}} onNavigate={navigate} />
      <ProjectEditor
        key={creating ? 'new-project' : 'closed'}
        project={creating ? {} : null}
        onClose={() => setCreating(false)}
      />
      <ArchivedProjects open={archived} onOpenChange={setArchived} mobile />
    </AccountBoundary>
  );
}
