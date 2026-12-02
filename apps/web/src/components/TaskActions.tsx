import {
  CalendarPlus,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from '@/src/components/ui/icons';
import { deletePlannerTask, useStore } from '@/src/store';
import type { Task } from '@myactivity/shared/domain';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from './ConfirmDialog';
import { TaskSchedule } from './TaskSchedule';
import { Button } from './ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';

export function TaskActions({
  task,
  onEdit,
  onAddSubtask,
  planner = false,
  moveUp,
  moveDown,
}: {
  task: Task;
  planner?: boolean;
  moveUp?: () => void;
  moveDown?: () => void;
  onEdit: () => void;
  onAddSubtask: () => void;
}) {
  const removeTask = useStore((state) => state.removeTask);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function remove() {
    console.debug('DBG-REMOVE id=' + task.id);
    setConfirmDelete(false);
    if (planner) {
      await deletePlannerTask(task.id);
      return;
    }
    if (!(await removeTask(task.id))) return;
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

  const confirmation = (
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
  );

  if (planner) {
    return (
      <div className="absolute -right-1 top-0" data-no-drag>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-11 text-muted-foreground min-[1100px]:size-8"
              aria-label={`Options for ${task.title}`}
            >
              <MoreHorizontal size={16} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onEdit}>Edit task</DropdownMenuItem>
            <DropdownMenuItem onSelect={onAddSubtask}>
              Add subtask
            </DropdownMenuItem>
            {(moveUp || moveDown) && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem disabled={!moveUp} onSelect={moveUp}>
                  Move up
                </DropdownMenuItem>
                <DropdownMenuItem disabled={!moveDown} onSelect={moveDown}>
                  Move down
                </DropdownMenuItem>
              </>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => setConfirmDelete(true)}
            >
              Delete task
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {confirmation}
      </div>
    );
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
            <TaskSchedule task={task} planner={planner}>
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
                onClick={(event) =>
                  event.shiftKey ? void remove() : setConfirmDelete(true)
                }
              >
                <Trash2 className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={6}>
              Delete task
            </TooltipContent>
          </Tooltip>
        </div>
      </div>

      {confirmation}
    </>
  );
}
