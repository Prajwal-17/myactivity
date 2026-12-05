import { undatedListOptions } from '@/src/features/workspace/task-lists';
import {
  undatedTaskList,
  undatedTaskLists,
  type UndatedTaskList,
} from '@myactivity/shared/domain/task-lists';
import type { Task } from '@myactivity/shared/domain';
import { useStore } from '@/src/store';
import { Fragment } from 'react';
import { ProjectProgressRing } from './ProjectProgressRing';
import { Check, Heading } from './ui/icons';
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
  includeArchivedCurrent = true,
}: {
  open: boolean;
  task: Pick<Task, 'projectId' | 'headingId' | 'date' | 'undatedList'> | null;
  count?: number;
  onClose: () => void;
  onRestoreFocus: () => void;
  onSelect: (destination: TaskMoveDestination) => void;
  includeArchivedCurrent?: boolean;
}) {
  const projects = useStore((state) => state.projects).filter(
    (project) =>
      !project.archived ||
      (includeArchivedCurrent && project.id === task?.projectId),
  );
  const currentList = task && !task.date ? undatedTaskList(task) : null;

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
            task?.headingId && task.projectId
              ? `heading:${task.projectId}:${task.headingId}`
              : (task?.projectId ??
                (currentList ? `list:${currentList}` : undefined))
          }
          label="Search projects"
        >
          <CommandInput
            aria-label="Search projects"
            placeholder="Search projects…"
            className="h-10.5 text-base"
          />
          <CommandList className="[--ui-container-inset:0.375rem]">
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
                  onSelect={() => select({ list })}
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
              <Fragment key={project.id}>
                <CommandItem
                  value={project.id}
                  keywords={[project.name]}
                  aria-label={project.name}
                  onSelect={() => select({ projectId: project.id })}
                >
                  <ProjectProgressRing
                    projectId={project.id}
                    className="size-4"
                  />
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    {project.name}
                  </span>
                  {project.archived && (
                    <span className="text-xs text-muted-foreground">
                      Archived
                    </span>
                  )}
                  {task?.projectId === project.id && !task.headingId && (
                    <Check aria-label="Current destination" />
                  )}
                </CommandItem>
                {project.headings?.map((heading) => (
                  <CommandItem
                    key={heading.id}
                    value={`heading:${project.id}:${heading.id}`}
                    keywords={[project.name, heading.name]}
                    aria-label={`${heading.name} in ${project.name}`}
                    className="ps-7"
                    onSelect={() =>
                      select({ projectId: project.id, headingId: heading.id })
                    }
                  >
                    <Heading />
                    <span className="min-w-0 flex-1 wrap-anywhere">
                      {heading.name}
                    </span>
                    {task?.projectId === project.id &&
                      task.headingId === heading.id && (
                        <Check aria-label="Current destination" />
                      )}
                  </CommandItem>
                ))}
              </Fragment>
            ))}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

export type TaskMoveDestination =
  | { list: UndatedTaskList }
  | { projectId: string; headingId?: string };
