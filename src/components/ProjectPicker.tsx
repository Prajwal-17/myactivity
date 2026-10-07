import { projectText } from '@/src/lib/project-colors';
import { cn } from '@/src/lib/utils';
import { useStore } from '@/src/store';
import { Check, ChevronDown, Hash, Inbox } from '@/src/components/ui/icons';
import { useState } from 'react';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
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
  const selected = allProjects.find((project) => project.id === value);
  const projects = allProjects.filter(
    (project) => !project.archived || project.id === value,
  );
  return (
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn('min-w-0 max-w-60 justify-start gap-2', className)}
          aria-label="Move to project"
        >
          {selected ? (
            <Hash
              className={`size-3.5 shrink-0 ${projectText[selected.color]}`}
            />
          ) : (
            <Inbox className="size-3.5 shrink-0 text-muted-foreground" />
          )}
          <span className="min-w-0 truncate">
            {selected?.name || 'Someday'}
          </span>
          <ChevronDown className="ml-auto size-3 shrink-0 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={12}
        sideOffset={6}
        className="w-[min(280px,calc(100vw-24px))] overflow-hidden rounded-xl p-0"
        aria-label="Choose project"
      >
        <div className="max-h-[min(280px,calc(var(--radix-popover-content-available-height)-8px))] overflow-y-auto overscroll-contain p-1.5">
          {[
            { id: '', name: 'Someday', color: '', archived: false },
            ...projects,
          ].map((p) => (
            <Button
              key={p.id}
              type="button"
              variant="ghost"
              aria-pressed={(value || '') === p.id}
              className="flex min-h-9 w-full cursor-pointer justify-start gap-2.5 rounded-md px-2.5 py-2 text-left text-xs max-[760px]:min-h-11"
              onClick={() => {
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
            </Button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
