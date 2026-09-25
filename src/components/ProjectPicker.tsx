import { projectText } from '@/src/lib/project-colors';
import { cn } from '@/src/lib/utils';
import { useStore } from '@/src/store';
import { Check, Hash, Inbox } from '@/src/components/ui/icons';
import { useState } from 'react';
import { AppDialog } from './AppDialog';
import { Button } from './ui/button';
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from './ui/command';
export function ProjectPicker({
  value,
  onChange,
  className,
}: {
  value: string | null;
  onChange: (id: string | null) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const allProjects = useStore((s) => s.projects);
  const projects = allProjects.filter((p) => !p.archived);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className={cn(className)}
        onClick={() => setOpen(true)}
        aria-label="Move to project"
      >
        <Hash size={14} />
        {allProjects.find((p) => p.id === value)?.name || 'Someday'}
      </Button>
      <AppDialog open={open} onOpenChange={setOpen} title="Move to project">
        <Command>
          <CommandInput placeholder="Search projects…" />
          <CommandList>
            <CommandEmpty>No projects found</CommandEmpty>
            {[{ id: '', name: 'Someday', color: '' }, ...projects].map((p) => (
              <CommandItem
                key={p.id}
                value={p.name}
                onSelect={() => {
                  onChange(p.id || null);
                  setOpen(false);
                }}
              >
                {p.id ? (
                  <Hash
                    className={`${projectText[p.color as keyof typeof projectText] || ''}`}
                    size={16}
                  />
                ) : (
                  <Inbox size={16} />
                )}
                <span>{p.name}</span>
                {(value || '') === p.id && <Check size={14} />}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </AppDialog>
    </>
  );
}
