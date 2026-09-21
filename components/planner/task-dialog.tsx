'use client';
import { SubtaskOutline } from '@/components/subtask-outline';
import { TaskEditor as AutoText } from '@/components/task-editor';
import { TaskImages } from '@/components/task-images';
import { Complete } from '@/components/task-list';
import {
  SelectionToolbar,
  useTaskSelection,
} from '@/components/task-selection';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { usePlanner } from '@/hooks/use-planner';
import { haptic } from '@/lib/haptics';
import {
  calendarDate,
  children,
  dateKey,
  monday,
  nextPosition,
  parseDate,
  shiftWeek,
  type Task,
  type Attention,
} from '@/lib/tasks';
import { cn } from '@/lib/utils';
import {
  CalendarDays,
  ChevronLeft,
  MoreHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

type TaskDialogProps = {
  current: Task | undefined;
  select: (id: string | null) => void;
  calendarOpen: boolean;
  setCalendarOpen: (value: boolean) => void;
  optionsOpen: boolean;
  setOptionsOpen: (value: boolean) => void;
  open: (id: string) => void;
  assignDate: (value: string) => void;
  deleteTask: (id: string) => void;
  move: (
    task: Task,
    week: string,
    parentId?: string | null,
    position?: number,
    assignedDate?: string | null,
  ) => void;
  planner: ReturnType<typeof usePlanner>;
  isMobile: boolean;
  selectionOrder: string[];
  selection: ReturnType<typeof useTaskSelection>;
  toggle: (task: Task) => void;
  setAttention: (task: Task, attention: Attention) => void;
  pasteTasks: (
    text: string,
    parentId?: string | null,
    week?: string,
    date?: string | null,
  ) => boolean;
  drawerNotice: { message: string; action: string } | null;
  setDrawerNotice: (notice: { message: string; action: string } | null) => void;
};
export function TaskDialog({
  current,
  select,
  calendarOpen,
  setCalendarOpen,
  optionsOpen,
  setOptionsOpen,
  open,
  assignDate,
  deleteTask,
  move,
  planner,
  isMobile,
  selectionOrder,
  selection,
  toggle,
  setAttention,
  pasteTasks,
  drawerNotice,
  setDrawerNotice,
}: TaskDialogProps) {
  const { create, patch, tasks } = planner;
  return (
    <Dialog
      open={!!current}
      onOpenChange={(value, details) => {
        if (
          !value &&
          document.querySelector('.drawer-subtasks[data-dragging="true"]')
        ) {
          details.cancel();
          return;
        }
        if (!value) select(null);
      }}
    >
      <DialogContent
        onKeyDown={(event) => {
          // Base UI contains arrow keys inside dialogs; let the active drag sensor receive them.
          if (
            event.currentTarget.querySelector(
              '.drawer-subtasks[data-dragging="true"]',
            )
          )
            event.preventBaseUIHandler();
        }}
        showCloseButton={false}
        className={cn('task-drawer ring-0')}
      >
        {current && (
          <>
            <div className={cn('drawer-grip')} aria-hidden="true" />
            <DialogTitle className={cn('sr-only')}>Edit task</DialogTitle>
            <DialogDescription className={cn('sr-only')}>
              Edit title, notes, date and subtasks. Changes save automatically.
            </DialogDescription>
            <div className={cn('drawer-top')}>
              {current.parentId && (
                <button
                  className="back-to-task"
                  onClick={() => open(current.parentId!)}
                >
                  <ChevronLeft size={16} /> Back
                </button>
              )}
              <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                <PopoverTrigger className={cn('date-trigger')}>
                  <CalendarDays size={17} />
                  {current.assignedDate
                    ? calendarDate(parseDate(current.assignedDate), true)
                    : current.week === 'someday'
                      ? 'Someday'
                      : 'No work day'}
                </PopoverTrigger>
                <PopoverContent className={cn('date-picker')} align="start">
                  <Calendar
                    mode="single"
                    weekStartsOn={1}
                    disabled={
                      current.parentId
                        ? (date) => monday(date) !== current.week
                        : undefined
                    }
                    selected={
                      current.assignedDate
                        ? parseDate(current.assignedDate)
                        : undefined
                    }
                    defaultMonth={
                      current.assignedDate
                        ? parseDate(current.assignedDate)
                        : new Date()
                    }
                    onSelect={(date) => {
                      if (date) assignDate(dateKey(date));
                    }}
                    className="bg-transparent [--cell-size:2rem]"
                    classNames={{
                      month: 'flex w-full flex-col gap-2',
                      week: 'mt-1 flex w-full',
                      today:
                        'rounded-md [&_button]:text-primary [&_button]:font-semibold [&_button]:bg-primary/10 [&_button[data-selected-single=true]]:bg-primary [&_button[data-selected-single=true]]:text-primary-foreground',
                    }}
                  />
                  {current.assignedDate && (
                    <Button variant="ghost" onClick={() => assignDate('')}>
                      Clear work day
                    </Button>
                  )}
                </PopoverContent>
              </Popover>
              <div className={cn('drawer-toolbar ml-auto flex items-center')}>
                <div className={cn('drawer-actions flex items-center gap-0.5')}>
                  <button
                    className={cn(
                      'quiet-button w-8 h-8 flex items-center justify-center text-muted-foreground rounded-[4px] hover:bg-accent hover:text-foreground delete-task hover:text-[#ef9b9b]',
                    )}
                    onClick={() => deleteTask(current.id)}
                    aria-label="Delete task"
                  >
                    <Trash2 size={17} />
                  </button>
                  <Popover open={optionsOpen} onOpenChange={setOptionsOpen}>
                    <PopoverTrigger
                      className={cn(
                        'quiet-button w-8 h-8 flex items-center justify-center text-muted-foreground rounded-[4px] hover:bg-accent hover:text-foreground move-trigger',
                      )}
                      aria-label="More task options"
                    >
                      <MoreHorizontal size={19} />
                    </PopoverTrigger>
                    <PopoverContent
                      side="bottom"
                      align="end"
                      className={cn('move-menu')}
                    >
                      <button
                        disabled={Boolean(current.parentId)}
                        onClick={() => {
                          const tomorrow = new Date();
                          tomorrow.setDate(tomorrow.getDate() + 1);
                          assignDate(dateKey(tomorrow));
                        }}
                      >
                        Tomorrow
                      </button>
                      <button
                        disabled={Boolean(current.parentId)}
                        onClick={() => assignDate(shiftWeek(monday(), 1))}
                      >
                        Next week
                      </button>
                      <button
                        disabled={Boolean(current.parentId)}
                        onClick={() => {
                          haptic();
                          move(current, 'someday');
                          setOptionsOpen(false);
                          select(null);
                          toast('Moved to Someday.');
                        }}
                      >
                        Someday
                      </button>
                      <button
                        onClick={() => {
                          planner.batch(() => {
                            const source = planner.tasksRef.current;
                            const copy = (
                              task: Task,
                              parentId: string | null,
                              afterId?: string,
                            ): string => {
                              const id = create(
                                parentId,
                                afterId,
                                task.title,
                                task.week,
                              );
                              patch(id, {
                                notes: task.notes,
                                assignedDate: task.assignedDate,
                                attention: task.attention,
                                isCommitment: task.isCommitment,
                                dueDate: task.dueDate,
                                snoozedUntil: task.snoozedUntil,
                              });
                              for (const child of children(source, task.id))
                                copy(child, id);
                              return id;
                            };
                            const latest = source.find(
                              (t) => t.id === current.id,
                            );
                            if (latest) {
                              haptic();
                              open(copy(latest, latest.parentId, latest.id));
                            }
                          });
                        }}
                      >
                        Duplicate
                      </button>
                      {!isMobile && selectionOrder.length > 0 && (
                        <button
                          onClick={() => {
                            selection.start();
                            setOptionsOpen(false);
                          }}
                        >
                          Select subtasks
                        </button>
                      )}
                      {current.parentId && (
                        <button
                          onClick={() =>
                            patch(current.id, {
                              parentId: null,
                              position: nextPosition(
                                tasks.filter((t) => t.week === current.week),
                                null,
                              ),
                            })
                          }
                        >
                          Make a main task
                        </button>
                      )}
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
              <button
                className={cn(
                  'icon-button inline-flex items-center justify-center rounded-[4px] w-9 h-9 text-muted-foreground [transition:background_0.12s] hover:bg-accent hover:text-white max-[700px]:w-8 max-[700px]:h-8',
                )}
                aria-label="Close task details"
                onClick={() => select(null)}
              >
                <X size={20} />
              </button>
            </div>
            <div className={cn('drawer-scroll')}>
              <div className={cn('drawer-title-row')}>
                <AutoText
                  linkPreview
                  key={current.id + '-title'}
                  value={current.title}
                  onCommit={(title) => patch(current.id, { title })}
                  className={cn(
                    current.completedAt &&
                      'line-through text-muted-foreground/70 decoration-muted-foreground/40',
                    'drawer-title transition-colors duration-150 flex-1 w-full text-[22px] font-medium leading-[1.4] py-0 px-0 tracking-[-0.5px] outline-none max-[700px]:text-[21px]',
                  )}
                  placeholder="Untitled task"
                  aria-label="Edit task title"
                  maxLength={500}
                />
                <Complete task={current} toggle={() => toggle(current)} />
              </div>
              <AutoText
                linkPreview
                key={current.id + '-notes'}
                enterSaves={false}
                className={cn('notes-input')}
                value={current.notes}
                onCommit={(notes) => patch(current.id, { notes })}
                aria-label="Task notes"
                placeholder="Add a few notes…"
                maxLength={20000}
              />
              <details className="task-attention-controls">
                <summary>Planning</summary>
                <fieldset
                  className="task-attention-options"
                  aria-label="Attention state"
                >
                  {(['now', 'next', 'parked'] as const).map((state) => (
                    <button
                      key={state}
                      type="button"
                      className={current.attention === state ? 'selected' : ''}
                      onClick={() => setAttention(current, state)}
                    >
                      {state === 'now'
                        ? 'Now'
                        : state === 'next'
                          ? 'This week'
                          : 'Later'}
                    </button>
                  ))}
                </fieldset>
                <label className="task-commitment-toggle">
                  <input
                    type="checkbox"
                    checked={current.isCommitment}
                    onChange={(event) =>
                      patch(current.id, { isCommitment: event.target.checked })
                    }
                  />
                  Keep visible until done
                </label>
                <label className="task-due-field">
                  <span>Due date</span>
                  <input
                    type="date"
                    value={current.dueDate ?? ''}
                    onChange={(event) =>
                      patch(current.id, {
                        dueDate: event.target.value || null,
                        ...(event.target.value ? { isCommitment: true } : {}),
                      })
                    }
                  />
                </label>
              </details>
              {!current.parentId && (
                <SubtaskOutline
                  key={current.id}
                  tasks={tasks}
                  parent={current}
                  toggle={toggle}
                  open={open}
                  remove={deleteTask}
                  patch={patch}
                  batch={planner.batch}
                  add={(title) => create(current.id, undefined, title)}
                  paste={(text) =>
                    pasteTasks(
                      text,
                      current.id,
                      current.week,
                      current.assignedDate,
                    )
                  }
                />
              )}
              <div className="task-attachments mt-4">
                <TaskImages key={current.id + '-images'} taskId={current.id} />
              </div>
            </div>
            <SelectionToolbar inline />
            {drawerNotice && (
              <output className="drawer-notice">
                <span>{drawerNotice.message}</span>
                <button
                  onClick={() => {
                    void planner
                      .undo(drawerNotice.action)
                      .then(() => setDrawerNotice(null))
                      .catch(() => toast.error('Could not undo deletion.'));
                  }}
                >
                  Undo
                </button>
                <button
                  aria-label="Dismiss notification"
                  onClick={() => setDrawerNotice(null)}
                >
                  <X size={15} />
                </button>
              </output>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
