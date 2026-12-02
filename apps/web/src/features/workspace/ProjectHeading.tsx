import { ProjectEditor } from '@/src/components/ProjectEditor';
import { Button } from '@/src/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/src/components/ui/dropdown-menu';
import {
  Archive,
  Copy,
  MoreHorizontal,
  Trash2,
} from '@/src/components/ui/icons';
import { useStore } from '@/src/store';
import type { Project } from '@myactivity/shared/domain';
import { useEffect, useRef, useState } from 'react';
import { useWorkspaceNavigation } from './navigation';

export function ProjectHeading({
  project,
  onCreated,
  onDelete,
}: {
  project?: Project;
  onCreated?: (id: string) => void;
  onDelete: (trigger: HTMLButtonElement | null) => void;
}) {
  const [duplicating, setDuplicating] = useState(false);
  const { navigate } = useWorkspaceNavigation();
  const optionsTrigger = useRef<HTMLButtonElement>(null);
  const openingDelete = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function duplicate() {
    if (!project || duplicating) return;
    setDuplicating(true);
    try {
      const id = await useStore.getState().duplicateProject(project.id);
      if (id) {
        if (mounted.current) navigate(`project:${id}`);
      }
    } finally {
      if (mounted.current) setDuplicating(false);
    }
  }

  return (
    <ProjectEditor
      project={project}
      onCreated={onCreated}
      actions={
        project && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                ref={optionsTrigger}
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Project options"
                className="shrink-0 text-muted-foreground max-mobile:size-11"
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
              <DropdownMenuItem
                disabled={duplicating}
                onSelect={async () => {
                  if (
                    await useStore
                      .getState()
                      .saveProject({ ...project, archived: !project.archived })
                  ) {
                    navigate('inbox');
                  }
                }}
              >
                <Archive aria-hidden="true" />
                {project.archived ? 'Restore project' : 'Archive project'}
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
        )
      }
    />
  );
}
