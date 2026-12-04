import type { TrashDestination } from '@myactivity/shared/domain';
import {
  dayKey,
  overdueLabel,
  taskDateLabel,
} from '@myactivity/shared/domain/dates';
import { useStore } from '@/src/store';
import { Button } from '@/src/components/ui/button';
import { RowContextMenu } from '@/src/components/ui/row-context-menu';
import { copyTasks } from '@/src/features/attachments/task-clipboard';
import {
  ArrowCounterClockwise,
  Check,
  Copy,
  File,
  FlagBanner,
  ListChecks,
  Paperclip,
  Trash2,
} from '@/src/components/ui/icons';
import { ProjectProgressRing } from '@/src/components/ProjectProgressRing';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/src/components/ui/command';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { taskLists } from './task-lists';
import type { TrashItem } from './use-trash';

export function TrashList({
  items,
  selectedId,
  onSelect,
  onMove,
  onDelete,
  canMove,
}: {
  items: TrashItem[];
  selectedId?: string;
  onSelect: (id: string) => void;
  onMove: (item: TrashItem, anchor: HTMLElement) => void;
  onDelete: (item: TrashItem, anchor: HTMLElement) => void;
  canMove: boolean;
}) {
  const projects = useStore((state) => state.projects);
  const projectNames = new Map(projects.map(({ id, name }) => [id, name]));
  const today = dayKey();

  return (
    <ul aria-label="Deleted tasks">
      {items.map((item) => {
        const { task, hasAttachments } = item;
        const project = task.projectId && projectNames.get(task.projectId);
        const overdue = task.date && !task.done && task.date < today;
        const selected = selectedId === task.id;
        return (
          <li key={task.id}>
            <RowContextMenu
              label={`Actions for deleted task ${task.title}`}
              actions={[
                [
                  {
                    label: 'Put back…',
                    icon: ArrowCounterClockwise,
                    disabled: !canMove,
                    opensPanel: true,
                    run: (anchor) => onMove(item, anchor),
                  },
                ],
                [
                  {
                    label: 'Delete permanently…',
                    icon: Trash2,
                    opensPanel: true,
                    destructive: true,
                    disabled: !canMove,
                    run: (anchor) => onDelete(item, anchor),
                  },
                ],
                [
                  {
                    label: 'Copy task',
                    icon: Copy,
                    run: () => void copyTasks([task]),
                  },
                ],
              ]}
            >
              <button
                type="button"
                data-task-main
                data-trash-task={task.id}
                aria-keyshortcuts="Shift+F10 Shift+Delete"
                aria-pressed={selected}
                aria-label={`Select deleted task: ${task.title}${overdue && task.date ? `, ${overdueLabel(task.date, today)}` : ''}`}
                className={`task-row-layout w-full rounded-md text-start transition-colors duration-feedback focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring data-[state=open]:bg-(--ui-selected) ${selected ? 'bg-sidebar-accent' : 'hover:bg-task-hover'}`}
                onClick={(event) => {
                  event.currentTarget.focus({ preventScroll: true });
                  onSelect(task.id);
                }}
                onFocus={() => onSelect(task.id)}
              >
                <span
                  aria-hidden="true"
                  className={`task-row-box grid place-items-center border ${task.done ? 'border-success text-success' : 'border-input'}`}
                >
                  {task.done && <Check className="size-2.5" />}
                </span>
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-x-2 text-base leading-6">
                    <span className="min-w-0 wrap-anywhere">{task.title}</span>
                    {task.date && (
                      <span
                        className={`inline-flex items-center gap-1 text-xs ${overdue ? 'text-destructive-foreground' : 'text-muted-foreground'}`}
                      >
                        {overdue && (
                          <FlagBanner
                            aria-hidden="true"
                            className="size-3 fill-current"
                          />
                        )}
                        {overdue
                          ? overdueLabel(task.date, today)
                          : taskDateLabel(task.date, today)}
                      </span>
                    )}
                    {task.notes.trim() && (
                      <File
                        aria-label="Has notes"
                        className="size-3.5 text-muted-foreground/70"
                      />
                    )}
                    {task.subtasks.length > 0 && (
                      <ListChecks
                        aria-label={`${task.subtasks.length} subtasks`}
                        className="size-3.5 text-muted-foreground/70"
                      />
                    )}
                    {hasAttachments && (
                      <Paperclip
                        aria-label="Has attachments"
                        className="size-3.5 text-muted-foreground/70"
                      />
                    )}
                  </span>
                  {project && (
                    <span className="block truncate text-xs leading-3.5 text-muted-foreground">
                      {project}
                    </span>
                  )}
                </span>
              </button>
            </RowContextMenu>
          </li>
        );
      })}
    </ul>
  );
}

const lists = [
  { destination: 'inbox', list: taskLists.capture },
  { destination: 'today', list: taskLists.today },
  { destination: 'upcoming', list: taskLists.upcoming },
  { destination: 'anytime', list: taskLists.anytime },
  { destination: 'someday', list: taskLists.inbox },
] as const;

export function TrashMoveDialog({
  task,
  busy,
  disabled,
  onClose,
  onRestoreFocus,
  onPick,
}: {
  task: TrashItem | null;
  busy: boolean;
  disabled: boolean;
  onClose: () => void;
  onRestoreFocus: () => void;
  onPick: (target: TrashDestination) => void;
}) {
  const projects = useStore((state) => state.projects);
  return (
    <Dialog
      open={Boolean(task)}
      onOpenChange={(open) => !open && !busy && onClose()}
    >
      <DialogContent
        className="flex max-h-[min(28rem,80dvh)] flex-col gap-0 overflow-hidden p-0"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus();
        }}
      >
        <DialogTitle className="px-3.5 pt-3">Move from Trash</DialogTitle>
        <DialogDescription className="truncate px-3.5 pb-3 pt-1">
          {task?.task.title}
        </DialogDescription>
        <Command loop label="Search destinations">
          <CommandInput placeholder="Search destinations…" />
          <CommandList>
            <CommandEmpty>No destinations found.</CommandEmpty>
            <CommandGroup heading="Lists">
              {lists.map(
                ({ list: { label, icon: Icon, fill, tone }, destination }) => (
                  <CommandItem
                    key={destination}
                    value={label}
                    disabled={disabled}
                    onSelect={() => onPick({ destination })}
                  >
                    <Icon
                      aria-hidden="true"
                      className={`[--task-list-icon-cutout:var(--popover)] ${destination === 'today' ? tone : ''} ${fill}`}
                    />
                    {label}
                    {destination === 'upcoming' && (
                      <span className="ml-auto text-xs text-muted-foreground">
                        Tomorrow
                      </span>
                    )}
                  </CommandItem>
                ),
              )}
            </CommandGroup>
            {projects.some((project) => !project.archived) && (
              <CommandGroup heading="Projects">
                {projects
                  .filter((project) => !project.archived)
                  .map((project) => (
                    <CommandItem
                      key={project.id}
                      value={`project:${project.id}`}
                      keywords={[project.name]}
                      disabled={disabled}
                      onSelect={() =>
                        onPick({
                          destination: 'project',
                          projectId: project.id,
                        })
                      }
                    >
                      <ProjectProgressRing
                        projectId={project.id}
                        className="size-4"
                      />
                      <span className="min-w-0 wrap-anywhere">
                        {project.name}
                      </span>
                    </CommandItem>
                  ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
        {busy && (
          <output className="px-3.5 py-2 text-xs text-muted-foreground">
            Moving task…
          </output>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function EmptyTrashButton({
  onClick,
  disabled,
}: {
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={disabled}
      onClick={onClick}
    >
      <Trash2 aria-hidden="true" className="size-3.5" />
      Empty Trash
    </Button>
  );
}
