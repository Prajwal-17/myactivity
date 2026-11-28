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

export function ProjectMoveDialog({
  open,
  value,
  date,
  onClose,
  onRestoreFocus,
  onSelect,
}: {
  open: boolean;
  value: string | null;
  date: string;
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
        className="flex max-h-[min(28rem,80dvh)] flex-col gap-0 overflow-hidden p-0"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus();
        }}
      >
        <DialogTitle className="py-3 pl-3.5">Move task</DialogTitle>
        <DialogDescription className="sr-only">
          Choose a project or move the task to Someday.
        </DialogDescription>
        <Command loop defaultValue={value || 'someday'} label="Search projects">
          <CommandInput
            aria-label="Search projects"
            placeholder="Search projects…"
          />
          <CommandList>
            <CommandEmpty>No projects found.</CommandEmpty>
            <CommandItem
              value="someday"
              aria-label="Someday"
              onSelect={() => select(null)}
            >
              <Inbox className="text-muted-foreground" />
              <span className="flex-1">Someday</span>
              {!value && !date && <Check aria-label="Current destination" />}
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
