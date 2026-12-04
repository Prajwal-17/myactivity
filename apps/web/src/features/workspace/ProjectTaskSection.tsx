import { useDroppable } from '@dnd-kit/core';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { ProjectHeading } from '@myactivity/shared/domain';
import { MAX_PROJECT_NAME_LENGTH } from '@myactivity/shared/domain/constants';
import { Button } from '@/src/components/ui/button';
import * as Dropdown from '@/src/components/ui/dropdown-menu';
import { MoreHorizontal, Trash2 } from '@/src/components/ui/icons';
import { Input } from '@/src/components/ui/input';

export function ProjectTaskSection({
  projectId,
  heading,
  draft,
  disabled,
  onRename,
  onCancel,
  onDelete,
  children,
}: {
  projectId: string;
  heading: ProjectHeading;
  draft: boolean;
  disabled: boolean;
  onRename: (name: string) => Promise<boolean>;
  onCancel: (restoreFocus: boolean) => void;
  onDelete: () => void;
  children: ReactNode;
}) {
  const label = useId();
  const input = useRef<HTMLInputElement>(null);
  const cancelBlur = useRef(false);
  const submitting = useRef(false);
  const [name, setName] = useState<string>();
  const { setNodeRef, isOver } = useDroppable({
    id: `project-heading:${heading.id}`,
    data: {
      kind: 'heading',
      headingId: heading.id,
      projectId,
      title: heading.name,
    },
    disabled: draft || disabled,
  });

  useEffect(() => {
    if (draft) input.current?.focus();
  }, [draft]);

  async function save() {
    if (cancelBlur.current || submitting.current) return;
    const trimmed = name?.trim();
    if (!trimmed || trimmed === heading.name) {
      if (draft) onCancel(false);
      else setName(undefined);
      return;
    }
    submitting.current = true;
    try {
      if (await onRename(trimmed))
        setName((current) => (current === name ? undefined : current));
    } finally {
      submitting.current = false;
    }
  }

  return (
    <section aria-labelledby={label} data-project-heading={heading.id}>
      <h2 id={label} className="sr-only">
        {heading.name || 'New heading'}
      </h2>
      <div
        ref={setNodeRef}
        data-drop-over={isOver || undefined}
        className="mb-1 flex min-w-0 items-center gap-2 rounded-md px-(--task-row-inset) pb-px data-[drop-over]:bg-(--ui-selected)"
      >
        <Input
          ref={input}
          aria-label={draft ? 'Heading name' : `Rename ${heading.name}`}
          placeholder="Heading name"
          className="h-8 w-auto max-w-full field-sizing-content rounded-none border-0 border-b border-transparent bg-transparent p-0 text-sm font-semibold text-foreground shadow-none hover:enabled:border-transparent focus:enabled:border-(--ui-focus) focus-visible:ring-0 max-mobile:h-10 forced-colors:focus:outline"
          maxLength={MAX_PROJECT_NAME_LENGTH}
          value={name ?? heading.name}
          onChange={(event) => setName(event.currentTarget.value)}
          onBlur={() => void save()}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === 'Enter') {
              event.preventDefault();
              if (draft && !name?.trim()) return;
              void save();
            } else if (event.key === 'Escape') {
              event.preventDefault();
              cancelBlur.current = true;
              setName(undefined);
              if (draft) onCancel(true);
              else event.currentTarget.blur();
              cancelBlur.current = false;
            }
          }}
        />
        {!draft && (
          <Dropdown.DropdownMenu>
            <Dropdown.DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={`Options for heading ${heading.name}`}
                className="ms-auto text-muted-foreground max-mobile:size-10"
              >
                <MoreHorizontal aria-hidden="true" />
              </Button>
            </Dropdown.DropdownMenuTrigger>
            <Dropdown.DropdownMenuContent align="end">
              <Dropdown.DropdownMenuItem
                variant="destructive"
                onSelect={onDelete}
              >
                <Trash2 />
                Delete heading
              </Dropdown.DropdownMenuItem>
            </Dropdown.DropdownMenuContent>
          </Dropdown.DropdownMenu>
        )}
      </div>
      {children}
    </section>
  );
}
