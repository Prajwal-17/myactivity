import { MAX_PROJECT_NAME_LENGTH } from '@myactivity/shared/domain/constants';
import { CircleIcon } from '@/src/components/ui/icons';
import { ProjectProgressRing } from './ProjectProgressRing';
import { toast } from 'sonner';
import { useStore } from '@/src/store';
import { useFlushAutosave } from '@/src/lib/use-flush-autosave';
import {
  projectDescriptionLimit,
  type Project,
} from '@myactivity/shared/domain';
import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { createProjectAutosave, type ProjectField } from './project-autosave';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';

export function ProjectEditor({
  project,
  actions,
  onCreated,
}: {
  project?: Project;
  actions?: ReactNode;
  onCreated?: (id: string) => void;
}) {
  const fields = useRef<HTMLFormElement>(null);
  const [arrival] = useState({
    newProject: !project,
    onCreated,
  });
  const [autosave] = useState(() =>
    createProjectAutosave({
      project,
      accountId: useStore.getState().user?.id,
      getWorkspace: useStore.getState,
    }),
  );

  useEffect(() => {
    const unsubscribe = autosave.subscribe({
      onError: (message) => {
        if (message)
          toast.error(message, {
            id: 'project-save-error',
            action: { label: 'Retry', onClick: () => void autosave.flush() },
          });
        else toast.dismiss('project-save-error');
      },
      onCreated: (id) => arrival.onCreated?.(id),
    });
    if (arrival.newProject) {
      const field = fields.current?.elements.namedItem('name');
      if (field instanceof HTMLInputElement)
        field.focus({ preventScroll: true });
    }
    return unsubscribe;
  }, [autosave, arrival]);
  useFlushAutosave(autosave.flush);

  useEffect(() => {
    for (const name of ['name', 'description'] as const) {
      const field = fields.current?.elements.namedItem(name);
      if (
        (field instanceof HTMLInputElement ||
          field instanceof HTMLTextAreaElement) &&
        document.activeElement !== field &&
        !autosave.hasPending(name)
      ) {
        field.value = project?.[name] ?? '';
      }
    }
  }, [autosave, project]);

  async function handleBlur(
    event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    const field = event.currentTarget;
    const name = field.name as ProjectField;
    await autosave.flush();
    if (
      field.isConnected &&
      document.activeElement !== field &&
      !autosave.hasPending(name)
    ) {
      const current = useStore
        .getState()
        .projects.find((item) => item.id === autosave.id);
      if (current) field.value = current[name] ?? '';
    }
  }

  function handleKeys(
    event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      (event.target as HTMLElement).blur();
    } else if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      void autosave.flush();
    }
  }

  return (
    <form
      ref={fields}
      aria-label={project ? 'Edit project' : 'New project'}
      onSubmit={(event) => {
        event.preventDefault();
        void autosave.flush();
      }}
      className="grid w-full min-w-0 grid-cols-[2rem_minmax(0,1fr)] items-start gap-x-2.5"
    >
      {project ? (
        <ProjectProgressRing
          projectId={project.id}
          className="mt-1 size-7 justify-self-center max-mobile:mt-2"
        />
      ) : (
        <CircleIcon
          aria-hidden="true"
          className="mt-1 size-7 justify-self-center text-project-blue max-mobile:mt-2"
          strokeWidth={2.3}
        />
      )}
      <div className="min-w-0">
        <h1 className="sr-only" tabIndex={-1}>
          {project?.name ?? 'New project'}
        </h1>
        <div className="flex min-w-0 items-center gap-1">
          <Input
            onKeyDown={handleKeys}
            onBlur={(event) => void handleBlur(event)}
            name="name"
            required
            maxLength={MAX_PROJECT_NAME_LENGTH}
            aria-label="Project name"
            placeholder="New project"
            autoComplete="off"
            autoCapitalize="words"
            defaultValue={project?.name ?? ''}
            onChange={(event) => autosave.update('name', event.target.value)}
            className="h-9 w-auto max-w-full field-sizing-content rounded-none border-0 border-b border-transparent bg-transparent px-0 py-0 text-2xl leading-9 font-semibold tracking-[-0.025em] shadow-none hover:enabled:border-transparent focus-visible:border-(--ui-focus) focus-visible:ring-0 sm:text-[28px] max-mobile:min-h-11 max-mobile:text-2xl dark:bg-transparent"
          />
          {actions}
        </div>
        <Textarea
          onKeyDown={handleKeys}
          onBlur={(event) => void handleBlur(event)}
          name="description"
          rows={1}
          maxLength={projectDescriptionLimit}
          aria-label="Project description"
          placeholder="Add a description…"
          autoCapitalize="sentences"
          defaultValue={project?.description ?? ''}
          onChange={(event) =>
            autosave.update('description', event.target.value)
          }
          className="mt-1 max-h-60 min-h-9 max-w-[64ch] resize-none rounded-none border-0 border-b border-transparent bg-transparent px-0 py-1.5 text-[15px] leading-6 text-muted-foreground shadow-none hover:enabled:border-transparent focus-visible:border-(--ui-focus) focus-visible:ring-0 focus-visible:text-foreground max-mobile:min-h-11 dark:bg-transparent"
        />
      </div>
    </form>
  );
}
