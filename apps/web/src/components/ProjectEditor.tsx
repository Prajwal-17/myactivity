import { Check, CircleIcon, Shuffle } from '@/src/components/ui/icons';
import {
  projectColorNames,
  projectFill,
  projectText,
} from '@/src/lib/project-colors';
import { useStore } from '@/src/store';
import {
  colors,
  projectDescriptionLimit,
  type Project,
} from '@myactivity/shared/domain';
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type SubmitEvent,
} from 'react';
import { toast } from 'sonner';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Textarea } from './ui/textarea';

export type ProjectField = 'name' | 'description' | 'color';

export const projectTitleStyle =
  'min-w-0 text-2xl leading-9 font-semibold tracking-[-0.025em] sm:text-[28px]';

export function ProjectEditor({
  project,
  initialFocus = 'name',
  onCancel,
  onSave,
}: {
  project?: Project;
  initialFocus?: ProjectField;
  onCancel: () => void;
  onSave: (id: string) => void;
}) {
  const [initial] = useState(project);
  const [name, setName] = useState(project?.name ?? '');
  const [description, setDescription] = useState(project?.description ?? '');
  const [color, setColor] = useState<Project['color']>(
    project?.color ?? 'blue',
  );
  const [paletteOpen, setPaletteOpen] = useState(initialFocus === 'color');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const inFlight = useRef(false);
  const mounted = useRef(false);
  const fields = useRef<HTMLFormElement>(null);

  useEffect(() => {
    mounted.current = true;
    if (initialFocus !== 'color')
      fields.current
        ?.querySelector<HTMLElement>(`[name="${initialFocus}"]`)
        ?.focus({ preventScroll: true });
    return () => {
      mounted.current = false;
    };
  }, [initialFocus]);

  const handleKeys = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || saving) return;
    if (event.key === 'Escape' && !paletteOpen) {
      event.preventDefault();
      onCancel();
    } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      fields.current?.requestSubmit();
    }
  });

  useEffect(() => {
    const form = fields.current;
    const onKeyDown = (event: KeyboardEvent) => handleKeys(event);
    form?.addEventListener('keydown', onKeyDown);
    return () => form?.removeEventListener('keydown', onKeyDown);
  }, []);

  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || !name.trim()) return;
    const store = useStore.getState();
    const current =
      project && store.projects.find(({ id }) => id === project.id);
    if (project && !current) return;

    const draft = {
      id: current?.id ?? crypto.randomUUID(),
      name: current && name === initial?.name ? current.name : name.trim(),
      description:
        current && description === (initial?.description ?? '')
          ? current.description
          : description.trim(),
      color: current && color === initial?.color ? current.color : color,
    };
    inFlight.current = true;
    setSaving(true);
    setError(false);
    try {
      if (await store.saveProject(draft)) {
        if (mounted.current) onSave(draft.id);
        toast.success(project ? 'Project updated' : 'Project created');
      } else if (mounted.current) setError(true);
    } finally {
      inFlight.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  return (
    <form
      ref={fields}
      aria-label={project ? 'Edit project' : 'New project'}
      aria-busy={saving}
      onSubmit={save}
      className="grid w-full min-w-0 grid-cols-[2rem_minmax(0,1fr)] items-start gap-x-2.5"
    >
      <Popover open={paletteOpen} onOpenChange={setPaletteOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={saving}
            aria-label="Project color"
            className={`mt-0.5 size-8 ${projectText[color]}`}
          >
            <CircleIcon
              aria-hidden="true"
              className="size-7"
              strokeWidth={2.3}
            />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-auto max-w-[calc(100vw-1.5rem)] p-3"
          aria-label="Project colors"
        >
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Project color</legend>
            <div className="flex flex-wrap items-center gap-1.5">
              {colors.map((choice) => (
                <Button
                  key={choice}
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={projectColorNames[choice]}
                  title={projectColorNames[choice]}
                  aria-pressed={color === choice}
                  onClick={() => {
                    setColor(choice);
                    setPaletteOpen(false);
                  }}
                  className="size-9 max-[760px]:size-10"
                >
                  <span
                    className={`grid size-5 place-items-center rounded-full text-background ${projectFill[choice]}`}
                  >
                    {color === choice && (
                      <Check aria-hidden="true" className="size-3.5" />
                    )}
                  </span>
                </Button>
              ))}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mt-2 px-1.5 text-muted-foreground max-[760px]:h-10"
              onClick={() => {
                const choices = colors.filter((choice) => choice !== color);
                setColor(choices[Math.floor(Math.random() * choices.length)]);
              }}
            >
              <Shuffle aria-hidden="true" />
              Random
            </Button>
          </fieldset>
        </PopoverContent>
      </Popover>
      <div className="min-w-0">
        <h1 className="sr-only" tabIndex={-1}>
          {project ? project.name : 'New project'}
        </h1>
        <Input
          name="name"
          required
          maxLength={60}
          aria-label="Project name"
          placeholder="New project"
          readOnly={saving}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className={`h-9 border-0 bg-transparent px-0 py-0 shadow-none focus-visible:ring-0 max-[760px]:text-2xl dark:bg-transparent ${projectTitleStyle}`}
        />
        <Textarea
          name="description"
          rows={1}
          maxLength={projectDescriptionLimit}
          aria-label="Project description"
          placeholder="Add a description…"
          readOnly={saving}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className="mt-1 max-h-60 min-h-9 resize-none border-0 bg-transparent px-0 py-1.5 text-[15px] leading-6 shadow-none focus-visible:ring-0 dark:bg-transparent"
        />
        {error && (
          <p role="alert" className="mt-2 text-sm text-destructive-foreground">
            Couldn’t save the project. Try again.
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            type="submit"
            disabled={!name.trim() || saving}
            className="max-[760px]:min-h-11"
          >
            {saving ? 'Saving…' : project ? 'Save changes' : 'Create project'}
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={saving}
            onClick={onCancel}
            className="text-muted-foreground max-[760px]:min-h-11"
          >
            Cancel
          </Button>
        </div>
      </div>
    </form>
  );
}
