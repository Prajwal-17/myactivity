import { projectText } from '@/src/lib/project-colors';
import { cn } from '@/src/lib/utils';
import { useStore } from '@/src/store';
import { Check, Hash, Inbox } from '@/src/components/ui/icons';
import { useState } from 'react';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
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
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn(className)}
          aria-label="Move to project"
        >
          <Hash size={14} />
          {allProjects.find((p) => p.id === value)?.name || 'Someday'}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={12}
        className="w-[min(300px,calc(100vw-24px))] p-0"
        aria-label="Choose project"
      >
        <Command>
          <CommandInput placeholder="Search projects…" />
          <CommandList>
            <CommandEmpty>No projects found</CommandEmpty>
            {[{ id: '', name: 'Someday', color: '' }, ...projects].map((p) => (
              <CommandItem
                key={p.id}
                value={p.id || 'inbox'}
                keywords={[p.name]}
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
                <span className="min-w-0 flex-1 truncate">{p.name}</span>
                {(value || '') === p.id && <Check size={14} />}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
