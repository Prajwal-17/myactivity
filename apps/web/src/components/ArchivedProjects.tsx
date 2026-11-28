import { Archive, ArrowCounterClockwise } from '@/src/components/ui/icons';
import { projectFill } from '@/src/lib/project-colors';
import { useStore } from '@/src/store';
import { toast } from 'sonner';
import { AppDialog } from './AppDialog';
import { Button } from './ui/button';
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
  const { projects, tasks, saveProject } = useStore();
  const archived = projects.filter((project) => project.archived);

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Archived projects"
      description="Archived projects stay out of your active workspace. Restore one whenever you need it."
      className="max-w-[440px] gap-2 sm:max-w-[440px]"
      mobileDrawer={mobile}
    >
      <ScrollArea className="max-h-[min(52dvh,420px)] pr-2">
        <div className="space-y-1">
          {archived.map((project) => {
            const count = tasks.filter(
              (task) => task.projectId === project.id,
            ).length;
            return (
              <div
                key={project.id}
                className="group flex min-h-10 items-center gap-2 rounded-md px-2 hover:bg-accent max-[760px]:min-h-11"
              >
                <span
                  aria-hidden="true"
                  className={`size-2 shrink-0 rounded-full ${projectFill[project.color]}`}
                />
                <div className="flex min-w-0 flex-1 items-baseline gap-2">
                  <p className="truncate text-[13px] font-medium text-foreground">
                    {project.name}
                  </p>
                  <p className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                    {count} {count === 1 ? 'task' : 'tasks'}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 gap-1.5 text-[12px] text-muted-foreground hover:text-foreground"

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
            <div className="flex min-h-24 flex-col items-center justify-center gap-1.5 px-4 text-center">
              <Archive className="size-5 text-muted-foreground" />
              <p className="text-[14px] font-medium text-foreground">
                No archived projects
              </p>
              <p className="max-w-[32ch] text-[12px] leading-5 text-muted-foreground">
                Projects you archive will remain available here.
              </p>
            </div>
          )}
        </div>
      </ScrollArea>
    </AppDialog>
  );
}
