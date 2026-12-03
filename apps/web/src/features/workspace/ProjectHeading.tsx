import {
  ProjectEditor,
  projectTitleStyle,
  type ProjectField,
} from '@/src/components/ProjectEditor';
import { Button } from '@/src/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/src/components/ui/dropdown-menu';
import {
  CircleIcon,
  Copy,
  MoreHorizontal,
  Trash2,
} from '@/src/components/ui/icons';
import { projectText } from '@/src/lib/project-colors';
import { useStore } from '@/src/store';
import type { Project } from '@myactivity/shared/domain';
import { useEffect, useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useWorkspaceNavigation } from './navigation';

export function ProjectHeading({
  project,
  onDelete,
}: {
  project: Project;
  onDelete: (trigger: HTMLButtonElement | null) => void;
}) {
  const [editing, setEditing] = useState<ProjectField | null>(null);
  const [duplicating, setDuplicating] = useState(false);
  const descriptionId = useId();
  const { navigate } = useWorkspaceNavigation();
  const heading = useRef<HTMLDivElement>(null);
  const optionsTrigger = useRef<HTMLButtonElement>(null);
  const openingDelete = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  function closeEditor() {
    setEditing(null);
    requestAnimationFrame(() => {
      heading.current
        ?.querySelector<HTMLElement>(`[data-edit-project="${editing}"]`)
        ?.focus({ preventScroll: true });
    });
  }

  async function duplicate() {
    if (duplicating) return;
    setDuplicating(true);
    try {
      const id = await useStore.getState().duplicateProject(project.id);
      if (id) {
        if (mounted.current) navigate(`project:${id}`);
        toast.success('Project duplicated');
      }
    } finally {
      if (mounted.current) setDuplicating(false);
    }
  }

  if (editing)
    return (
      <ProjectEditor
        project={project}
        initialFocus={editing}
        onCancel={closeEditor}
        onSave={closeEditor}
      />
    );

  return (
    <div
      ref={heading}
      className="grid w-full min-w-0 grid-cols-[2rem_minmax(0,1fr)] items-start gap-x-2.5"
    >
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Edit project color"
        data-edit-project="color"
        onClick={() => setEditing('color')}
        className={`mt-0.5 size-8 ${projectText[project.color]}`}
      >
        <CircleIcon aria-hidden="true" className="size-7" strokeWidth={2.3} />
      </Button>
      <div className="min-w-0">
        <div className="flex min-w-0 items-start gap-1">
          <h1 tabIndex={-1} className={projectTitleStyle}>
            <button
              type="button"
              title="Edit project name"
              data-edit-project="name"
              onClick={() => setEditing('name')}
              className="block max-w-full rounded-sm text-start [overflow-wrap:anywhere] hover:text-muted-foreground"
            >
              {project.name}
            </button>
          </h1>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                ref={optionsTrigger}
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Project options"
                className="shrink-0 self-start text-muted-foreground max-[760px]:size-10"
              >
                <MoreHorizontal aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              aria-label="Project options"
              align="start"
              onCloseAutoFocus={(event) => {
                if (!openingDelete.current) return;
                event.preventDefault();
                openingDelete.current = false;
                onDelete(optionsTrigger.current);
              }}
            >
              <DropdownMenuItem
                disabled={duplicating}
                onSelect={() => void duplicate()}
              >
                <Copy aria-hidden="true" />
                Duplicate
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                disabled={duplicating}
                onSelect={() => {
                  openingDelete.current = true;
                }}
              >
                <Trash2 aria-hidden="true" />
                Delete project
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <button
          type="button"
          aria-label="Edit project description"
          aria-describedby={project.description ? descriptionId : undefined}
          data-edit-project="description"
          onClick={() => setEditing('description')}
          className="mt-1 block min-h-9 max-w-[64ch] rounded-sm py-1.5 text-start text-[15px] leading-6 whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere] hover:text-foreground max-[760px]:min-h-11"
        >
          <span id={descriptionId}>
            {project.description || 'Add a description…'}
          </span>
        </button>
      </div>
    </div>
  );
}
