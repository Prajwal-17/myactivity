import {
  Archive,
  ArrowCounterClockwise,
  Hash,
} from '@/src/components/ui/icons';
import { projectText } from '@/src/lib/project-colors';
import { useStore } from '@/src/store';
import { useState } from 'react';
import { toast } from 'sonner';
import { AppDialog } from './AppDialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { ScrollArea } from './ui/scroll-area';

export function ArchivedProjects({
  open,
  onOpenChange,
  mobile = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mobile?: boolean;
}) {
  const { projects, tasks, saveProject, busy } = useStore();
  const [query, setQuery] = useState('');
  const archived = projects.filter(
    (project) =>
      project.archived &&
      project.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setQuery('');
      }}
      title="Archived projects"
      description="Archived projects stay out of your active workspace. Restore one whenever you need it."
      className="max-w-[520px] gap-4"
      mobileDrawer={mobile}
    >
      <Input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Find an archived project…"
        aria-label="Search archived projects"
      />
      <ScrollArea className="max-h-[min(52dvh,420px)] pr-2">
        <div className="space-y-1">
          {archived.map((project) => {
            const count = tasks.filter(
              (task) => task.projectId === project.id,
            ).length;
            return (
              <div
                key={project.id}
                className="group flex min-h-12 items-center gap-3 rounded-lg px-2.5 hover:bg-accent"
              >
                <Hash
                  className={`size-4 ${projectText[project.color as keyof typeof projectText] || ''}`}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium text-foreground">
                    {project.name}
                  </p>
                  <p className="text-[12px] text-muted-foreground">
                    {count} {count === 1 ? 'task' : 'tasks'}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 gap-1.5 text-[12px] text-muted-foreground hover:text-foreground"
                  disabled={busy}
                  onClick={async () => {
                    if (await saveProject({ ...project, archived: false })) {
                      toast.success(`${project.name} restored`);
                    }
                  }}
                >
                  <ArrowCounterClockwise className="size-3.5" />
                  Restore
                </Button>
              </div>
            );
          })}
          {!archived.length && (
            <div className="flex min-h-40 flex-col items-center justify-center gap-2 px-6 text-center">
              <Archive className="size-5 text-muted-foreground" />
              <p className="text-[14px] font-medium text-foreground">
                {query ? 'No archived projects found' : 'No archived projects'}
              </p>
              <p className="max-w-[32ch] text-[12px] leading-5 text-muted-foreground">
                {query
                  ? 'Try a different project name.'
                  : 'Projects you archive will remain available here.'}
              </p>
            </div>
          )}
        </div>
      </ScrollArea>
    </AppDialog>
  );
}
