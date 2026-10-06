import {
  CalendarPlus,
  Copy,
  FolderInput,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from '@/src/components/ui/icons';
import { useStore } from '@/src/store';
import type { Task } from '@/src/types';
import { useState } from 'react';
import { toast } from 'sonner';
import { AppDialog } from './AppDialog';
import { ConfirmDialog } from './ConfirmDialog';
import { TaskSchedule } from './TaskSchedule';
import { Button } from './ui/button';
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from './ui/command';
import * as Menu from './ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';

export function TaskActions({
  task,
  onEdit,
  onAddSubtask,
}: {
  task: Task;
  onEdit: () => void;
  onAddSubtask: () => void;
}) {
  const store = useStore();
  const [moving, setMoving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function duplicate() {
    if (
      await store.addTask({
        title: `${task.title} (copy)`,
        notes: task.notes,
        projectId: task.projectId,
        date: task.date,
        time: task.time,
        done: false,
        completedAt: null,
        subtasks: task.subtasks.map((subtask) => ({
          ...subtask,
          id: crypto.randomUUID(),
        })),
      })
    )
      toast.success('Task duplicated');
  }

  async function remove() {
    setConfirmDelete(false);
    if (!(await store.removeTask(task.id))) return;
    toast('Task deleted', {
      action: {
        label: 'Undo',
        onClick: () => {
          const state = useStore.getState();
          void state.commit({
            projects: state.projects,
            tasks: [
              ...state.tasks,
              {
                ...task,
                projectId: state.projects.some(
                  (project) => project.id === task.projectId,
                )
                  ? task.projectId
                  : null,
              },
            ],
          });
        },
      },
    });
  }

  return (
    <>
      <div
        data-no-drag
        className="task-actions relative flex items-center gap-1 self-start max-[760px]:hidden min-[761px]:absolute min-[761px]:right-0 min-[761px]:top-1.5 min-[761px]:z-10"
      >
        <div className="task-actions-desktop pointer-events-none hidden items-center gap-0.5 rounded-md border border-border bg-popover/95 p-0.5 opacity-0 shadow-sm transition-opacity min-[761px]:flex motion-reduce:transition-none">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 text-muted-foreground"
                aria-label={`Add subtask to ${task.title}`}
                onClick={onAddSubtask}
              >
                <Plus className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={6}>
              Add subtask
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 text-muted-foreground"
                aria-label={`Edit ${task.title}`}
                onClick={onEdit}
              >
                <Pencil className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={6}>
              Edit task
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TaskSchedule task={task}>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7 text-muted-foreground"
                  aria-label={`Reschedule ${task.title}`}
                >
                  <CalendarPlus className="size-3.5" />
                </Button>
              </TooltipTrigger>
            </TaskSchedule>
            <TooltipContent side="top" sideOffset={6}>
              Move date or time
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 text-muted-foreground hover:text-destructive-foreground"
                aria-label={`Delete ${task.title}`}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={6}>
              Delete task
            </TooltipContent>
          </Tooltip>
        </div>

        <div>
          <Menu.DropdownMenu>
            <Menu.DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 text-muted-foreground"
                aria-label={`Task actions: ${task.title}`}
              >
                <MoreHorizontal size={17} />
              </Button>
            </Menu.DropdownMenuTrigger>
            <Menu.DropdownMenuContent align="end">
              <Menu.DropdownMenuItem onSelect={onAddSubtask}>
                <Plus size={14} />
                Add subtask
              </Menu.DropdownMenuItem>
              <Menu.DropdownMenuItem onSelect={onEdit}>
                <Pencil size={14} />
                Edit task
              </Menu.DropdownMenuItem>
              <Menu.DropdownMenuItem onSelect={() => setMoving(true)}>
                <FolderInput size={14} />
                Move to project
              </Menu.DropdownMenuItem>
              <Menu.DropdownMenuItem onSelect={() => void duplicate()}>
                <Copy size={14} />
                Duplicate
              </Menu.DropdownMenuItem>
              <Menu.DropdownMenuItem
                className="text-destructive-foreground focus:text-destructive-foreground"
                onSelect={() => setConfirmDelete(true)}
              >
                <Trash2 size={14} />
                Delete
              </Menu.DropdownMenuItem>
            </Menu.DropdownMenuContent>
          </Menu.DropdownMenu>
        </div>
      </div>

      <AppDialog open={moving} onOpenChange={setMoving} title="Move to project">
        <Command>
          <CommandInput placeholder="Search projects…" />
          <CommandList>
            <CommandEmpty>No projects found</CommandEmpty>
            {[
              { id: '', name: 'Someday' },
              ...store.projects.filter((project) => !project.archived),
            ].map((project) => (
              <CommandItem
                key={project.id}
                value={project.id || 'inbox'}
                keywords={[project.name]}
                onSelect={async () => {
                  setMoving(false);
                  if (
                    await store.updateTask(task.id, {
                      projectId: project.id || null,
                    })
                  ) {
                    toast.success(`Moved to ${project.name}`);
                  }
                }}
              >
                {project.name}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </AppDialog>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this task?"
        description="This task and its subtasks will be removed. You can undo this immediately afterward."
        cancelLabel="Keep task"
        confirmLabel="Delete task"
        busy={false}
        onConfirm={() => void remove()}
      />
    </>
  );
}
