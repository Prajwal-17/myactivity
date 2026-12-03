import { projectText } from '@/src/lib/project-colors';
import { useStore } from '@/src/store';
import { Check, CircleIcon, Inbox } from './ui/icons';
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
  value,
  date,
  count = 1,
  onClose,
  onRestoreFocus,
  onSelect,
}: {
  open: boolean;
  value: string | null | undefined;
  date: string;
  count?: number;
  onClose: () => void;
  onRestoreFocus: () => void;
  onSelect: (id: string | null) => void;
}) {
  const projects = useStore((state) => state.projects).filter(
    (project) => !project.archived || project.id === value,
  );

  function select(id: string | null) {
    onSelect(id);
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
          Choose a project or Someday.
        </DialogDescription>
        <Command
          loop
          vimBindings={false}
          defaultValue={
            value ?? (value === null && !date ? 'someday' : undefined)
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
            <CommandItem
              value="someday"
              aria-label="Someday"
              onSelect={() => select(null)}
            >
              <Inbox className="text-muted-foreground" />
              <span className="flex-1">Someday</span>
              {value === null && !date && (
                <Check aria-label="Current destination" />
              )}
            </CommandItem>
            {projects.map((project) => (
              <CommandItem
                key={project.id}
                value={project.id}
                keywords={[project.name]}
                aria-label={project.name}
                onSelect={() => select(project.id)}
              >
                <CircleIcon className={projectText[project.color]} />
                <span className="min-w-0 flex-1 wrap-anywhere">
                  {project.name}
                </span>
                {project.archived && (
                  <span className="text-xs text-muted-foreground">
                    Archived
                  </span>
                )}
                {value === project.id && (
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
