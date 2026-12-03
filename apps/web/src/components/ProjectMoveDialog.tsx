import { undatedListOptions } from '@/src/features/workspace/task-lists';
import {
  undatedTaskList,
  undatedTaskLists,
  type UndatedTaskList,
} from '@myactivity/shared/domain/task-lists';
import type { Task } from '@myactivity/shared/domain';
import { useStore } from '@/src/store';
import { Check, CircleIcon } from './ui/icons';
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from './ui/command';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from './ui/dialog';
import { commandDialog, commandOverlay } from './ui/styles';

export function ProjectMoveDialog({
  open,
  task,
  count = 1,
  onClose,
  onRestoreFocus,
  onSelect,
}: {
  open: boolean;
  task: Pick<Task, 'projectId' | 'date' | 'undatedList'>;
  count?: number;
  onClose: () => void;
  onRestoreFocus: () => void;
  onSelect: (destination: TaskMoveDestination) => void;
}) {
  const projects = useStore((state) => state.projects).filter(
    (project) => !project.archived || project.id === task.projectId,
  );
  const activeProject = projects.find(
    (project) => project.id === task.projectId && !project.archived,
  );
  const currentList =
    task.projectId || task.date ? undefined : undatedTaskList(task);

  function select(destination: TaskMoveDestination) {
    onSelect(destination);
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        showCloseButton={false}
        overlayClassName={commandOverlay}
        className={commandDialog}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus();
        }}
      >
        <DialogTitle className="sr-only">
          {count === 1 ? 'Move task' : `Move ${count} tasks`}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Choose a list or project.
        </DialogDescription>
        <Command
          loop
          vimBindings={false}
          defaultValue={
            task.projectId ?? (currentList && `list:${currentList}`)
          }
          label="Search projects"
        >
          <CommandInput
            aria-label="Search projects"
            placeholder="Search projects…"
            className="h-10.5 text-base"
          />
          <CommandList className="p-1.5 scroll-p-1.5">
            <CommandEmpty className="px-2 py-4 text-start text-sm">
              No projects found.
            </CommandEmpty>
            {undatedTaskLists.map((list) => {
              const {
                label,
                icon: Icon,
                tone,
                fill,
              } = undatedListOptions[list];
              return (
                <CommandItem
                  key={list}
                  value={`list:${list}`}
                  keywords={[label]}
                  aria-label={label}
                  onSelect={() =>
                    select({
                      list,
                      projectId:
                        list === 'anytime' ? (activeProject?.id ?? null) : null,
                    })
                  }
                >
                  <Icon aria-hidden="true" className={`${tone} ${fill}`} />
                  <span className="flex-1">{label}</span>
                  {currentList === list && (
                    <Check aria-label="Current destination" />
                  )}
                </CommandItem>
              );
            })}
            {projects.map((project) => (
              <CommandItem
                key={project.id}
                value={project.id}
                keywords={[project.name]}
                aria-label={project.name}
                onSelect={() => select({ projectId: project.id })}
              >
                <CircleIcon className="text-project-blue" />
                <span className="min-w-0 flex-1 wrap-anywhere">
                  {project.name}
                </span>
                {project.archived && (
                  <span className="text-xs text-muted-foreground">
                    Archived
                  </span>
                )}
                {task.projectId === project.id && (
                  <Check aria-label="Current destination" />
                )}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

export type TaskMoveDestination =
  | { list: UndatedTaskList; projectId: string | null }
  | { projectId: string };
