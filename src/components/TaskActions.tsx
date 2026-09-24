import { useStore } from '@/src/store';
import type { Task } from '@/src/types';
import { Copy, FolderInput, MoreHorizontal, Pencil } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { AppDialog } from './AppDialog';
import { Button } from './ui/button';
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from './ui/command';
import * as Menu from './ui/dropdown-menu';
export function TaskActions({
  task,
  onEdit,
}: {
  task: Task;
  onEdit: () => void;
}) {
  const store = useStore();
  const [moving, setMoving] = useState(false);
  return (
    <div
      data-no-drag
      className="task-actions [align-self:start] [&_>_button]:w-[24px] [&_>_button]:h-[26px] [&_>_button]:text-muted-foreground max-[760px]:[&_>_button]:h-[28px]"
    >
      <Menu.DropdownMenu>
        <Menu.DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Task actions: ${task.title}`}
          >
            <MoreHorizontal size={17} />
          </Button>
        </Menu.DropdownMenuTrigger>
        <Menu.DropdownMenuContent align="end">
          <Menu.DropdownMenuItem onSelect={onEdit}>
            <Pencil size={14} />
            Edit task
          </Menu.DropdownMenuItem>
          <Menu.DropdownMenuItem onSelect={() => setMoving(true)}>
            <FolderInput size={14} />
            Move to project
          </Menu.DropdownMenuItem>
          <Menu.DropdownMenuItem
            disabled={store.busy}
            onSelect={async () => {
              if (
                await store.addTask({
                  title: `${task.title} (copy)`,
                  notes: task.notes,
                  projectId: task.projectId,
                  date: task.date,
                  time: task.time,
                  done: false,
                  completedAt: null,
                  subtasks: task.subtasks.map((s) => ({
                    ...s,
                    id: crypto.randomUUID(),
                  })),
                })
              )
                toast.success('Task duplicated');
            }}
          >
            <Copy size={14} />
            Duplicate
          </Menu.DropdownMenuItem>
        </Menu.DropdownMenuContent>
      </Menu.DropdownMenu>
      <AppDialog open={moving} onOpenChange={setMoving} title="Move to project">
        <Command>
          <CommandInput placeholder="Search projects…" />
          <CommandList>
            <CommandEmpty>No projects found</CommandEmpty>
            {[
              { id: '', name: 'Inbox' },
              ...store.projects.filter((p) => !p.archived),
            ].map((p) => (
              <CommandItem
                key={p.id}
                value={p.name}
                disabled={store.busy}
                onSelect={async () => {
                  if (
                    await store.updateTask(task.id, { projectId: p.id || null })
                  ) {
                    setMoving(false);
                    toast.success(`Moved to ${p.name}`);
                  }
                }}
              >
                {p.name}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </AppDialog>
    </div>
  );
}
