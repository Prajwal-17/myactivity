import { useDroppable } from '@dnd-kit/core';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { ProjectHeading } from '@myactivity/shared/domain';
import { MAX_PROJECT_NAME_LENGTH } from '@myactivity/shared/domain/constants';
import { Button } from '@/src/components/ui/button';
import * as Dropdown from '@/src/components/ui/dropdown-menu';
import { MoreHorizontal, Trash2 } from '@/src/components/ui/icons';
import { Input } from '@/src/components/ui/input';
import { createAutosave } from '@/src/lib/autosave';
import { useFlushAutosave } from '@/src/lib/use-flush-autosave';
import { useStore } from '@/src/store';
import { toast } from 'sonner';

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
  onRename: (name: string, allowCreate: boolean) => Promise<boolean>;
  onCancel: (restoreFocus: boolean) => void;
  onDelete: () => void;
  children: ReactNode;
}) {
  const label = useId();
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState<string>();
  const [autosave] = useState(() => {
    const accountId = useStore.getState().user?.id;
    let allowCreate = draft;
    return createAutosave(
      async (value: string) => {
        const next = value.trim();
        if (!next || useStore.getState().user?.id !== accountId) return true;
        const saved = await onRename(next, allowCreate);
        if (saved) allowCreate = false;
        return saved;
      },
      (saved, retry) => {
        const id = `heading-save-${heading.id}`;
        if (saved) toast.dismiss(id);
        else
          toast.error('Couldn’t save on this device.', {
            id,
            action: { label: 'Retry', onClick: () => void retry() },
          });
      },
    );
  });
  useFlushAutosave(autosave.flush);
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

  async function finish(restoreFocus: boolean) {
    if (draft && !name?.trim()) {
      onCancel(restoreFocus);
      return;
    }
    if ((await autosave.flush()) && input.current !== document.activeElement)
      setName((current) => (current === name ? undefined : current));
  }

  return (
    <section aria-labelledby={label} data-project-heading={heading.id}>
      <h2 id={label} className="sr-only">
        {heading.name || 'New heading'}
      </h2>
      <div
        ref={setNodeRef}
        data-drop-over={isOver || undefined}
        className="mb-1 flex min-w-0 items-center gap-2 rounded-t-md border-b border-(--ui-edge) px-(--task-row-inset) has-[input:focus]:border-(--ui-focus) data-[drop-over]:bg-(--ui-selected)"
      >
        <Input
          ref={input}
          aria-label={draft ? 'Heading name' : `Rename ${heading.name}`}
          placeholder="Heading name"
          className="h-8 w-auto max-w-full field-sizing-content rounded-none border-0 bg-transparent p-0 text-base font-bold text-foreground shadow-none focus-visible:ring-0 max-mobile:h-10 forced-colors:focus:outline"
          maxLength={MAX_PROJECT_NAME_LENGTH}
          value={name ?? heading.name}
          onChange={(event) => {
            const value = event.currentTarget.value;
            setName(value);
            autosave.update(value);
          }}
          onBlur={() => void finish(false)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === 'Enter') {
              event.preventDefault();
              void autosave.flush();
            } else if (event.key === 'Escape') {
              event.preventDefault();
              if (draft && !name?.trim()) void finish(true);
              else event.currentTarget.blur();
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
