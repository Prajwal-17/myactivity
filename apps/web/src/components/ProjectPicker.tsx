import { projectFill } from '@/src/lib/project-colors';
import { cn } from '@/src/lib/utils';
import { useStore } from '@/src/store';
import { Check, ChevronDown, Inbox } from '@/src/components/ui/icons';
import { useState } from 'react';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import {
  Command,
  CommandInput,
  CommandList,
  CommandItem,
  CommandEmpty,
} from './ui/command';
export function ProjectPicker({
  value,
  onChange,
  className,
  side = 'bottom',
}: {
  value: string | null;
  onChange: (id: string | null) => void;
  className?: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const allProjects = useStore((s) => s.projects);
  const selected = allProjects.find((project) => project.id === value);
  const projects = allProjects.filter(
    (project) => !project.archived || project.id === value,
  );
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setQuery('');
      }}
      modal
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn('min-w-0 max-w-60 justify-start gap-2', className)}
          aria-label="Move to project"
        >
          {selected ? (
            <span
              aria-hidden="true"
              className={`size-2.5 shrink-0 rounded-full ${projectFill[selected.color]}`}
            />
          ) : (
            <Inbox className="size-3.5 shrink-0 text-muted-foreground" />
          )}
          <span className="min-w-0 truncate">{selected?.name || 'Inbox'}</span>
          <ChevronDown className="ml-auto size-3 shrink-0 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        side={side}
        align="start"
        collisionPadding={12}
        sideOffset={6}
        className="w-[min(280px,calc(100vw-24px))] overflow-hidden rounded-xl p-0"
        aria-label="Choose project"
      >
        <Command loop defaultValue={value || 'inbox'} label="Search projects">
          <CommandInput
            aria-label="Search projects"
            placeholder="Search projects…"
            value={query}
            onValueChange={setQuery}
          />
          <CommandList className="max-h-[min(280px,calc(var(--radix-popover-content-available-height)-64px))]">
            <CommandEmpty>No projects found.</CommandEmpty>
            {[
              { id: '', name: 'Inbox', color: '', archived: false },
              ...projects,
            ].map((p) => (
              <CommandItem
                key={p.id}
                value={p.id || 'inbox'}
                keywords={[p.name]}
                aria-label={p.name}
                className="min-h-9 text-xs"
                onSelect={() => {
                  onChange(p.id || null);
                  setOpen(false);
                }}
              >
                {p.id ? (
                  <span
                    aria-hidden="true"
                    className={`size-2.5 shrink-0 rounded-full ${projectFill[p.color as keyof typeof projectFill]}`}
                  />
                ) : (
                  <Inbox size={16} />
                )}
                <span className="min-w-0 flex-1 break-words leading-5">
                  {p.name}
                </span>
                {p.archived && (
                  <span className="text-[11px] text-muted-foreground">
                    Archived
                  </span>
                )}
                <span className="flex size-4 shrink-0 items-center justify-center">
                  {(value || '') === p.id && (
                    <Check className="size-3.5 text-foreground" />
                  )}
                </span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
