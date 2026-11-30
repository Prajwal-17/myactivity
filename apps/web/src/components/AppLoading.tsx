import {
  MagnifyingGlass,
  MoreHorizontal,
  Plus,
} from '@/src/components/ui/icons';
import { cn } from '@/src/lib/utils';
import { taskListGroups, taskLists } from '@/src/features/workspace/task-lists';
import type { TaskListView } from '@/src/features/workspace/routes';

const rowWidths = [
  'w-[46%]',
  'w-[63%]',
  'w-[38%]',
  'w-[54%]',
  'w-[42%]',
  'w-[58%]',
];

function LoadingBar({ className }: { className?: string }) {
  return (
    <span
      className={cn('block h-2.5 rounded-sm bg-muted-foreground/15', className)}
    />
  );
}

export function AppLoading({ view }: { view: TaskListView }) {
  const { label, icon: Icon, tone, fill } = taskLists[view];
  return (
    <div
      className="workspace-frame min-h-dvh bg-background min-[1101px]:[--workspace-rail-offset:var(--workspace-rail-width)]"
      data-testid="workspace-loading"
    >
      <output className="sr-only" aria-live="polite" aria-busy="true">
        Loading your workspace…
      </output>
      <div aria-hidden="true" className="ms-(--workspace-rail-offset)">
        <div className="fixed inset-y-0 start-0 hidden w-(--workspace-rail-width) border-e border-sidebar-border bg-sidebar p-2.5 min-[1101px]:block">
          <div className="mb-4 flex h-8 items-center gap-2.5 px-2">
            <LoadingBar className="w-24" />
          </div>
          <div className="space-y-4">
            {taskListGroups.map((group) => (
              <div key={group[0]}>
                {group.map((id) => (
                  <div
                    key={id}
                    className={cn(
                      'flex h-8 items-center gap-2.5 rounded-lg px-2.5',
                      id === view && 'bg-sidebar-accent',
                    )}
                  >
                    <LoadingBar className="size-3.5" />
                    <LoadingBar className="w-14" />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
        <main className="workspace-content mx-auto flex min-h-dvh w-full max-w-[944px] flex-col px-8 pt-14 max-[1050px]:px-6 max-[760px]:px-3 max-[760px]:pt-6">
          <div
            data-loading-header
            className="mb-6 flex items-center gap-2.5 px-2.5 pt-1 sm:mb-8"
          >
            <Icon
              className={`size-6 [--task-list-icon-cutout:var(--background)] ${tone} ${fill}`}
            />
            <span className="text-[26px] font-semibold leading-8 tracking-[-0.025em]">
              {label}
            </span>
          </div>
          <div data-loading-tasks className="min-w-0 motion-safe:animate-pulse">
            {rowWidths.map((width) => (
              <div
                key={width}
                data-loading-task-row
                className="task-row-layout"
              >
                <span className="task-row-box border border-(--ui-checkbox-edge)" />
                <span
                  data-loading-task-heading
                  className="flex h-6 min-w-0 flex-1 items-center"
                >
                  <LoadingBar className={width} />
                </span>
              </div>
            ))}
          </div>
        </main>
        <div className="fixed inset-e-0 start-(--workspace-rail-offset) bottom-0 hidden h-(--workspace-action-height) items-center border-t border-sidebar-border bg-(--workspace-action-background) px-3 text-muted-foreground min-[761px]:flex">
          <div className="mx-auto grid w-full max-w-(--workspace-action-content-width) grid-cols-3 gap-1">
            {[Plus, MagnifyingGlass, MoreHorizontal].map(
              (ToolbarIcon, index) => (
                <ToolbarIcon key={index} className="mx-auto size-4.5" />
              ),
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
