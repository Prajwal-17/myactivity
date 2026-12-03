import {
  MagnifyingGlass,
  MoreHorizontal,
  Plus,
} from '@/src/components/ui/icons';
import { cn } from '@/src/lib/utils';
import { taskListGroups, taskLists } from '@/src/features/workspace/task-lists';
import type { TaskListView } from '@/src/features/workspace/routes';
import {
  workspaceHeading,
  workspaceHeadingColumn,
  workspacePageTitle,
} from '@/src/features/workspace/workspace-styles';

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
        <main
          className={cn('workspace-content min-h-dvh', workspaceHeadingColumn)}
        >
          <div
            data-loading-header
            className={cn(
              workspacePageTitle,
              'flex items-start justify-between gap-3',
              view !== 'upcoming' && 'px-1.5',
            )}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="-ml-1 hidden size-8 shrink-0 desktop:max-[1101px]:block" />
              <Icon
                className={`size-6 [--task-list-icon-cutout:var(--background)] ${tone} ${fill}`}
              />
              <span data-loading-title className={workspaceHeading}>
                {label}
              </span>
            </div>
            <span className="size-8 shrink-0 mobile-layout:min-h-9 max-mobile:size-10" />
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
        <div className="fixed inset-e-0 start-(--workspace-rail-offset) bottom-0 hidden h-(--workspace-action-height) items-center border-t border-sidebar-border bg-(--workspace-action-background) px-3 text-muted-foreground desktop:flex">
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
