import { Check, Shuffle } from '@/src/components/ui/icons';
import { useWorkspaceNavigation } from '@/src/features/workspace/navigation';
import { projectColorNames, projectFill } from '@/src/lib/project-colors';
import { useStore } from '@/src/store';
import { colors, type Project } from '@myactivity/shared/domain';
import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { toast } from 'sonner';
import { AppDialog } from './AppDialog';
import { Button } from './ui/button';
import { DialogFooter } from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';
export function ProjectEditor({
  project,
  onClose,
}: {
  project: Partial<Project> | null;
  onClose: () => void;
}) {
  const store = useStore();
  const { navigate } = useWorkspaceNavigation();
  const [saving, setSaving] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [name, setName] = useState(project?.name || '');
  const [color, setColor] = useState<Project['color']>(
    project?.color || 'violet',
  );
  async function save(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving || !name.trim()) return;
    setSaving(true);
    const id = project?.id || crypto.randomUUID();
    const saved = await store.saveProject({
      id,
      name: name.trim(),
      color,
      archived: project?.archived || false,
    });
    if (mounted.current) setSaving(false);
    if (saved) {
      if (mounted.current) {
        onClose();
        navigate(`project:${id}`);
      }
      toast.success(project?.id ? 'Project updated' : 'Project created');
    }
  }
  return (
    <AppDialog
      open={project !== null}
      onOpenChange={(v) => !v && onClose()}
      title={project?.id ? 'Edit project' : 'New project'}
      compactHeader
    >
      <form onSubmit={save} className="space-y-3">
        <div inert={saving} aria-busy={saving} className="space-y-3">
          <Label className="flex flex-col items-stretch gap-2">
            Project name
            <Input
              required
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Project name"
            />
          </Label>
          <fieldset>
            <legend className="mb-2 text-xs text-muted-foreground">
              Project color
            </legend>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setColor(colors[Math.floor(Math.random() * colors.length)])
                }
              >
                <Shuffle size={15} />
                Random
              </Button>
              {colors.map((c) => (
                <Button
                  key={c}
                  type="button"
                  variant="ghost"
                  aria-label={projectColorNames[c]}
                  title={projectColorNames[c]}
                  aria-pressed={color === c}
                  onClick={() => setColor(c)}
                  className={`size-9 rounded-full p-0 text-background hover:opacity-90 ${projectFill[c]} ${color === c ? 'outline-2 outline-offset-3 outline-foreground' : ''}`}
                >
                  {color === c && <Check size={15} />}
                </Button>
              ))}
            </div>
          </fieldset>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={!name.trim() || saving}>
            {saving
              ? 'Saving…'
              : project?.id
                ? 'Save changes'
                : 'Create project'}
          </Button>
        </DialogFooter>
      </form>
    </AppDialog>
  );
}
