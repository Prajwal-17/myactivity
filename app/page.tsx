'use client';
import { useSearchParams } from 'next/navigation';
import { cn } from '@/lib/utils';
import { haptic } from '@/lib/haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig, useReducedMotion } from 'motion/react';
import { Toaster, toast } from 'sonner';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  pointerWithin,
  type CollisionDetection,
  type DragMoveEvent,
  type DragOverEvent,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import {
  Calendar as CalendarIcon,
  CalendarDays,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from '@/components/ui/popover';
import { usePlanner } from '@/hooks/use-planner';
import { useUI } from '@/lib/ui-store';
import {
  children,
  dateKey,
  descendants,
  monday,
  nextPosition,
  parseDate,
  shiftWeek,
  type Task,
} from '@/lib/tasks';
import { CheckboxMark } from '@/components/ui/checkbox';
import { Calendar } from '@/components/ui/calendar';
import { SubtaskOutline } from '@/components/subtask-outline';
import { TaskImages } from '@/components/task-images';
import { Button } from '@/components/ui/button';
import { TaskEditor as AutoText } from '@/components/task-editor';
import { Complete, TaskSection } from '@/components/task-list';
import {
  outlineRows,
  selectionRoots,
  selectionSubtree,
  groupPositions,
  projectDayDrop,
  type DropPlan,
} from '@/lib/task-tree';
import { authClient } from '@/lib/auth-client';
import {
  clearOffline,
  readOffline,
  materialize,
  rememberOwner,
  syncOffline,
  watchOffline,
} from '@/lib/offline';
import {
  TaskSelectionContext,
  SelectionToolbar,
  useTaskSelection,
} from '@/components/task-selection';
import { OfflineStatus } from '@/components/offline-status';

function weekNumber(week: string) {
  const d = parseDate(week);
  d.setDate(d.getDate() + 3);
  const first = new Date(d.getFullYear(), 0, 4, 12);
  return (
    1 +
    Math.round(
      (parseDate(monday(d)).getTime() - parseDate(monday(first)).getTime()) /
        604800000,
    )
  );
}
function weekRange(week: string) {
  const start = parseDate(week),
    end = parseDate(shiftWeek(week, 1));
  end.setDate(end.getDate() - 1);
  const month = (d: Date) => d.toLocaleDateString('en', { month: 'short' });
  return `${start.getDate()}${start.getMonth() === end.getMonth() ? '' : ' ' + month(start)}–${end.getDate()} ${month(end)}`;
}
function SignIn() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const params = useSearchParams();
  const message =
    error ||
    (params.has('error')
      ? 'Could not sign in. Use the Google account linked to your planner.'
      : '');
  return (
    <main className="min-h-dvh grid place-items-center px-6">
      <div className="w-full max-w-80 -mt-[6vh]">
        <h1 className="text-[30px] font-semibold leading-tight tracking-tight">
          A little space for your week.
        </h1>
        <p className="mt-3 mb-7 text-sm text-muted-foreground">
          Your tasks, notes, and everything in between.
        </p>
        <button
          disabled={busy}
          className="flex w-full items-center justify-center gap-3 rounded-lg bg-[#e6e6eb] px-5 py-3 text-sm font-medium text-[#17171a] transition-colors hover:bg-white disabled:opacity-60"
          onClick={async () => {
            if (window.self !== window.top) {
              window.open(
                window.location.origin + '/',
                '_blank',
                'noopener,noreferrer',
              );
              return;
            }
            setBusy(true);
            setError('');
            try {
              const result = await authClient.signIn.social({
                provider: 'google',
                callbackURL: '/',
                errorCallbackURL: '/?error=google',
              });
              if (result.error) {
                setError(
                  'Google sign-in is not available yet. Please try again later.',
                );
                setBusy(false);
              }
            } catch {
              setError('Could not connect. Please try again.');
              setBusy(false);
            }
          }}
        >
          {busy ? (
            <LoaderCircle size={18} className="animate-spin" />
          ) : (
            <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.51h3.24c1.9-1.75 2.98-4.33 2.98-7.36ZM12 22c2.7 0 4.96-.9 6.62-2.41l-3.24-2.51c-.9.6-2.04.97-3.38.97-2.6 0-4.8-1.76-5.59-4.12H3.07v2.59A10 10 0 0 0 12 22ZM6.41 13.93A6 6 0 0 1 6.1 12c0-.67.12-1.32.31-1.93V7.48H3.07A10 10 0 0 0 2 12c0 1.61.39 3.14 1.07 4.52l3.34-2.59ZM12 5.95c1.47 0 2.79.51 3.83 1.51l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.93 5.48l3.34 2.59C7.2 7.71 9.4 5.95 12 5.95Z"
              />
            </svg>
          )}
          Continue with Google
        </button>
        {message && (
          <p role="alert" className="mt-4 text-sm text-[#f0a3a3]">
            {message}
          </p>
        )}
      </div>
    </main>
  );
}

export default function Page() {
  const { data: session, isPending, refetch } = authClient.useSession();
  const [cachedEmail, setCachedEmail] = useState('');
  const [storageReady, setStorageReady] = useState(false);
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        if (session) await rememberOwner(session.user.email);
        const stored = await readOffline();
        if (alive) {
          setCachedEmail(stored.email);
          setStorageReady(true);
        }
        if (session) void syncOffline();
      } catch (error) {
        if (alive) {
          setStorageReady(true);
          toast.error(
            error instanceof Error
              ? error.message
              : 'Browser storage is unavailable.',
          );
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [session]);
  useEffect(
    () =>
      watchOffline(() => {
        void readOffline().then((stored) => setCachedEmail(stored.email));
      }),
    [],
  );
  if (!storageReady || (isPending && !cachedEmail))
    return (
      <main
        className={cn(
          'loading-screen min-h-dvh grid place-items-center text-muted-foreground',
        )}
        aria-label="Opening your planner"
      >
        <LoaderCircle className={cn('spin animate-spin')} size={22} />
      </main>
    );
  return (
    <MotionConfig reducedMotion="user">
      {cachedEmail ? (
        <Planner
          email={cachedEmail}
          signOut={async () => {
            try {
              if (!navigator.onLine)
                throw new Error('Reconnect before signing out.');
              const stored = await readOffline();
              if (stored.jobs.length)
                throw new Error(
                  'Your offline changes need to sync before signing out.',
                );
              const result = await authClient.signOut();
              if (result.error)
                throw new Error(result.error.message || 'Could not sign out.');
              await clearOffline();
              setCachedEmail('');
              void refetch();
            } catch (error) {
              toast.error(
                error instanceof Error ? error.message : 'Could not sign out.',
              );
            }
          }}
        />
      ) : (
        <SignIn />
      )}
      <Toaster
        theme="dark"
        position="bottom-center"
        closeButton
        offset={24}
        mobileOffset={{
          left: 16,
          right: 16,
          bottom: 'max(16px, env(safe-area-inset-bottom))',
        }}
        toastOptions={{ className: 'planner-toast', duration: 4000 }}
      />
    </MotionConfig>
  );
}
function Planner({ email, signOut }: { email: string; signOut: () => void }) {
  const { week, selected, setWeek, select } = useUI();
  const reducedMotion = useReducedMotion();
  const [runningWeek, setRunningWeek] = useState(() => monday());
  useEffect(() => {
    const refresh = () => setRunningWeek(monday());
    const timer = setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  const planner = usePlanner(week),
    {
      tasks,
      create,
      paste: pasteOutline,
      patch,
      remove,
      loading,
      error,
    } = planner;
  const pasteTasks = useCallback(
    (
      text: string,
      parentId: string | null = null,
      targetWeek?: string,
      date: string | null = null,
    ) => {
      try {
        return pasteOutline(text, parentId, targetWeek, date).length > 0;
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Could not paste tasks.',
        );
        return false;
      }
    },
    [pasteOutline],
  );
  const afterSave = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (planner.saving || error || !afterSave.current) return;
    const action = afterSave.current;
    afterSave.current = null;
    action();
  }, [planner.saving, error]);
  const [active, setActive] = useState<string | null>(null),
    [dropPlan, setDropPlan] = useState<DropPlan | null>(null),
    [optionsOpen, setOptionsOpen] = useState(false),
    [accountOpen, setAccountOpen] = useState(false),
    [weekPickerOpen, setWeekPickerOpen] = useState(false),
    [calendarOpen, setCalendarOpen] = useState(false),
    [confirmDelete, setConfirmDelete] = useState(false);
  const [hideCompleted, setHideCompleted] = useState(false);
  const [imageTaskIds, setImageTaskIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    let alive = true;
    const refresh = () => {
      void readOffline()
        .then((state) => {
          if (alive)
            setImageTaskIds(
              new Set(materialize(state).images.map((i) => i.taskId)),
            );
        })
        .catch(() => {});
    };
    refresh();
    const unwatch = watchOffline(refresh);
    return () => {
      alive = false;
      unwatch();
    };
  }, []);
  const dates = Array.from({ length: 7 }, (_, i) => {
    const d = parseDate(week);
    d.setDate(d.getDate() + i);
    return dateKey(d);
  });
  const current = tasks.find((t) => t.id === selected),
    dragged = tasks.find((t) => t.id === active);
  const selectionOrder = current
    ? outlineRows(descendants(tasks, current.id), current.id).map(
        (r) => r.task.id,
      )
    : [
        ...dates.flatMap((date) =>
          outlineRows(
            tasks.filter(
              (t) => t.week === week && !t.parentId && t.assignedDate === date,
            ),
          ),
        ),
        ...outlineRows(
          tasks.filter((t) => t.week === 'someday' && !t.parentId),
        ),
      ].map((r) => r.task.id);
  const selection = useTaskSelection(
    selectionOrder,
    current ? `editor:${current.id}` : week,
    (ids) => {
      planner.batch(() =>
        selectionRoots(planner.tasksRef.current, ids).forEach((task) =>
          remove(task.id),
        ),
      );
    },
    planner.undo,
  );
  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      const target = event.target;
      if (
        loading ||
        event.defaultPrevented ||
        event.clipboardData?.files.length
      )
        return;
      if (
        target instanceof Element &&
        target.closest(
          'input, textarea, [contenteditable="true"], [role="textbox"], [data-slot="popover-content"]',
        )
      )
        return;
      // Don't create tasks behind an image viewer or another nested modal.
      if (
        document.querySelectorAll('[role="dialog"]').length > (current ? 1 : 0)
      )
        return;
      const text = event.clipboardData?.getData('text/plain');
      if (!text?.trim()) return;
      event.preventDefault();
      pasteTasks(
        text,
        current ? (current.parentId ?? current.id) : null,
        current?.week ?? 'someday',
        current?.assignedDate ?? null,
      );
    };
    window.addEventListener('paste', paste);
    return () => window.removeEventListener('paste', paste);
  }, [current, week, loading, pasteTasks]);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const dragRoots = selectionRoots(
    tasks,
    active ? (selection.ids.includes(active) ? selection.ids : [active]) : [],
  );
  const draggedIds = selectionSubtree(
    tasks,
    dragRoots.map((t) => t.id),
  );
  const collisions: CollisionDetection = (args) => {
    const valid = args.droppableContainers.filter(
      (c) => !draggedIds.has(String(c.id)),
    );
    if (args.pointerCoordinates) {
      const hits = pointerWithin({ ...args, droppableContainers: valid });
      const rows = hits.filter((h) => !String(h.id).startsWith('section:'));
      if (rows.length) return rows;
      if (pointerWithin(args).some((hit) => draggedIds.has(String(hit.id))))
        return [];
      return hits;
    }
    const rows = args.droppableContainers.filter(
      (c) =>
        !String(c.id).startsWith('section:') &&
        (!draggedIds.has(String(c.id)) || c.id === active),
    );
    return closestCenter({
      ...args,
      droppableContainers: rows.length ? rows : valid,
    });
  };
  const toggle = useCallback(
    (t: Task) => {
      haptic();
      setCalendarOpen(false);
      patch(t.id, {
        completed: !t.completedAt,
        completedDate: dateKey(new Date()),
      });
    },
    [patch],
  );
  const navigate = (value: string) => {
    if (planner.hasPending()) {
      afterSave.current = () => setWeek(value);
      return;
    }
    setWeek(value);
  };
  const open = (id: string) => {
    setConfirmDelete(false);
    setOptionsOpen(false);
    select(id);
  };
  const toolsState = useRef({ tasks, week });
  useEffect(() => {
    toolsState.current = { tasks, week };
  }, [tasks, week]);
  useEffect(() => {
    const context = (
      document as Document & {
        modelContext?: {
          registerTool: (
            tool: unknown,
            options: { signal: AbortSignal },
          ) => void | Promise<void>;
        };
      }
    ).modelContext;
    if (!context?.registerTool) return;
    const lifecycle = new AbortController();
    try {
      void Promise.resolve(
        context.registerTool(
          {
            name: 'list_week_tasks',
            description: 'Read the current weekly tasks and Someday list.',
            inputSchema: {
              type: 'object',
              properties: {},
              additionalProperties: false,
            },
            annotations: { readOnlyHint: true, untrustedContentHint: true },
            execute: (input: unknown) => {
              if (
                input === null ||
                typeof input !== 'object' ||
                Object.keys(input).length
              )
                throw new Error('Expected an empty object.');
              return {
                week: toolsState.current.week,
                tasks: toolsState.current.tasks.map(
                  ({
                    id,
                    title,
                    parentId,
                    completedDate,
                    assignedDate,
                    week,
                  }) => ({
                    id,
                    title,
                    parentId,
                    completedDate,
                    assignedDate,
                    week,
                  }),
                ),
              };
            },
          },
          { signal: lifecycle.signal },
        ),
      ).catch(() => {});
    } catch {}
    return () => lifecycle.abort();
  }, []);
  function move(
    task: Task,
    target: string,
    parentId: string | null = null,
    position?: number,
    assignedDate: string | null = null,
  ) {
    patch(task.id, {
      week: target,
      parentId,
      position:
        position ??
        nextPosition(
          tasks.filter((t) => t.week === target),
          parentId,
        ),
      assignedDate,
    });
  }
  function projection(event: DragMoveEvent | DragOverEvent | DragEndEvent) {
    if (!event.over || (event.delta.x === 0 && event.delta.y === 0))
      return null;
    const rect = event.active.rect.current.translated;
    const activator = event.activatorEvent;
    const startY =
      'clientY' in activator
        ? Number(activator.clientY)
        : 'touches' in activator
          ? (activator as TouchEvent).touches[0]?.clientY
          : undefined;
    const y =
      startY !== undefined
        ? startY + event.delta.y
        : rect
          ? rect.top + rect.height / 2
          : 0;
    const after = y >= event.over.rect.top + event.over.rect.height / 2;
    return projectDayDrop(
      tasks.filter((t) => !t.parentId),
      dragRoots.find((t) =>
        descendants(tasks, t.id).some((child) => child.id === event.active.id),
      )?.id || String(event.active.id),
      String(event.over.id),
      after,
      draggedIds,
    );
  }
  function dragEnd(event: DragEndEvent) {
    const destination = projection(event);
    setActive(null);
    setDropPlan(null);
    if (destination)
      planner.batch(() => {
        for (const { task, position } of groupPositions(
          tasks,
          dragRoots,
          destination,
        ))
          move(
            task,
            destination.week,
            destination.parentId,
            position,
            destination.assignedDate,
          );
      });
  }
  function assignDate(value: string) {
    if (!current || current.parentId) return;
    haptic();
    setOptionsOpen(false);
    setCalendarOpen(false);
    if (!value) {
      move(current, 'someday');
      return;
    }
    const target = monday(parseDate(value));
    patch(current.id, {
      assignedDate: value,
      ...(target !== current.week ? { week: target, parentId: null } : {}),
    });
    if (target !== week) {
      select(null);
      toast(
        `Moved to the week of ${parseDate(target).toLocaleDateString('en', { day: 'numeric', month: 'short' })}.`,
      );
    }
  }
  return (
    <TaskSelectionContext.Provider value={selection}>
      <main data-dragging={Boolean(active)} className={cn('planner-shell')}>
        <header
          className={cn(
            'week-header gap-6 mb-5 min-h-10.5 max-[700px]:gap-2.5 max-[700px]:mb-4.5 max-[700px]:min-h-8.5 flex items-center justify-between',
          )}
        >
          <div
            className={cn(
              'week-heading pl-2 [&_h1]:text-[28px] [&_h1]:leading-[1.15] [&_h1]:mt-0 [&_h1]:mr-0 [&_h1]:mb-0 [&_h1]:ml-0 [&_h1]:tracking-[-1.35px] [&_h1]:font-semibold [&_p]:text-sm [&_p]:text-muted-foreground [&_p]:mt-0 [&_p]:mr-0 [&_p]:mb-0 [&_p]:ml-0 [&_p]:whitespace-nowrap max-[700px]:gap-1 max-[700px]:flex-col max-[700px]:items-start max-[700px]:[&_h1]:text-[25px] max-[700px]:[&_h1]:tracking-[-1.1px] max-[700px]:[&_p]:text-xs flex items-baseline gap-4',
            )}
          >
            <h1 className={cn('font-semibold tracking-tight')}>
              <Popover open={weekPickerOpen} onOpenChange={setWeekPickerOpen}>
                <PopoverTrigger
                  aria-label="Choose a week"
                  className="month-picker-trigger"
                >
                  {parseDate(week).toLocaleDateString('en', {
                    month: 'short',
                    year: 'numeric',
                  })}
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  className="w-auto p-2 bg-popover border-border"
                >
                  <Calendar
                    mode="single"
                    weekStartsOn={1}
                    selected={parseDate(week)}
                    defaultMonth={parseDate(week)}
                    onSelect={(date) => {
                      if (date) {
                        navigate(monday(date));
                        setWeekPickerOpen(false);
                      }
                    }}
                  />
                </PopoverContent>
              </Popover>
            </h1>
          </div>
          <nav
            className={cn(
              'week-navigation flex items-center gap-1 [&_.today-button]:w-auto [&_.today-button]:min-w-17.5 [&_.today-button]:pt-0 [&_.today-button]:pr-2.25 [&_.today-button]:pb-0 [&_.today-button]:pl-2.25 [&_.today-button]:mr-1.25 [&_.today-button]:rounded-[4px] [&_.today-button]:gap-1.5 [&_.today-button]:text-muted-foreground max-[700px]:gap-0.75',
            )}
            aria-label="Week navigation"
          >
            <button
              className={cn(
                `icon-button inline-flex items-center justify-center rounded-[4px] w-9 h-9 text-muted-foreground [transition:background_0.12s] hover:bg-accent hover:text-white max-[700px]:w-8 max-[700px]:h-8 today-button [&_span]:text-[11px] [&_span]:font-[550] [&_span]:tabular-nums [&_span]:whitespace-nowrap [&.is-current]:text-primary ${week === runningWeek ? 'is-current' : ''}`,
              )}
              aria-label={`Back to current week, W-${weekNumber(runningWeek)}`}
              title={`This week · ${weekRange(runningWeek)}`}
              onClick={() => navigate(runningWeek)}
            >
              <CalendarIcon size={19} strokeWidth={1.6} aria-hidden="true" />
              <span>W-{weekNumber(runningWeek)}</span>
            </button>
            <button
              className={cn(
                'icon-button inline-flex items-center justify-center rounded-[4px] w-9 h-9 text-muted-foreground [transition:background_0.12s] hover:bg-accent hover:text-white max-[700px]:w-8 max-[700px]:h-8',
              )}
              aria-label="Previous week"
              onClick={() => navigate(shiftWeek(week, -1))}
            >
              <ChevronLeft size={21} />
            </button>
            <button
              className={cn(
                'icon-button inline-flex items-center justify-center rounded-[4px] w-9 h-9 text-muted-foreground [transition:background_0.12s] hover:bg-accent hover:text-white max-[700px]:w-8 max-[700px]:h-8',
              )}
              aria-label="Next week"
              onClick={() => navigate(shiftWeek(week, 1))}
            >
              <ChevronRight size={21} />
            </button>
            <Popover open={accountOpen} onOpenChange={setAccountOpen}>
              <PopoverTrigger
                className={cn(
                  'icon-button inline-flex items-center justify-center rounded-[4px] w-9 h-9 text-muted-foreground [transition:background_0.12s] hover:bg-accent hover:text-white max-[700px]:w-8 max-[700px]:h-8 account-button ml-3.25 max-[700px]:ml-1.25',
                )}
                aria-label="Account"
              >
                <UserRound size={19} />
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className={cn(
                  'account-menu [&[data-slot=popover-content]]:bg-popover [&[data-slot=popover-content]]:border [&[data-slot=popover-content]]:border-border [&[data-slot=popover-content]]:shadow-[0_12px_40px_#0007] [&[data-slot=popover-content]]:outline-none [&[data-slot=popover-content]]:[--color-background:var(--color-popover)] w-max max-w-[calc(100vw_-_32px)] gap-3 py-3.5 px-3.5 [&_span]:text-[13px] [&_span]:text-muted-foreground [&_span]:wrap-anywhere [&_button]:text-sm [&_button]:text-left',
                )}
              >
                <span>{email}</span>
                <button onClick={() => setHideCompleted((v) => !v)}>
                  {hideCompleted ? 'Show completed' : 'Hide completed'}
                </button>
                <button
                  onClick={() => {
                    selection.start();
                    setAccountOpen(false);
                  }}
                >
                  Select tasks
                </button>
                <button
                  onClick={() => {
                    setAccountOpen(false);
                    void selection.undoAction();
                  }}
                >
                  Undo last action
                </button>
                <button
                  onClick={() => {
                    if (planner.hasPending()) afterSave.current = signOut;
                    else signOut();
                  }}
                >
                  Sign out
                </button>
              </PopoverContent>
            </Popover>
          </nav>
        </header>
        <OfflineStatus />
        {!current && <SelectionToolbar />}
        {error && (
          <div
            className={cn(
              'error-banner flex items-center justify-between gap-4 rounded-lg bg-[#251719] text-[#f0b5b5] text-sm py-3 px-3.75 mb-4.5 [&_button]:underline',
            )}
            role="alert"
          >
            <span>{error}</span>
            <button onClick={planner.retry}>Retry</button>
          </div>
        )}
        <DndContext
          sensors={sensors}
          collisionDetection={collisions}
          onDragStart={(e) => {
            if (!selection.ids.includes(String(e.active.id))) selection.clear();
            setActive(String(e.active.id));
            setDropPlan(null);
          }}
          onDragMove={(e) => setDropPlan(projection(e))}
          onDragOver={(e) => setDropPlan(projection(e))}
          onDragEnd={dragEnd}
          onDragCancel={() => {
            setActive(null);
            setDropPlan(null);
          }}
        >
          {loading ? (
            <div
              className={cn(
                'week-loading h-44 flex items-center justify-center gap-2.5 text-sm text-muted-foreground',
              )}
            >
              <LoaderCircle size={19} className={cn('spin animate-spin')} />
              <span>Opening your week…</span>
            </div>
          ) : (
            <>
              <div className="week-grid">
                {dates.slice(0, 5).map((date) => (
                  <TaskSection
                    key={date}
                    week={week}
                    date={date}
                    tasks={tasks}
                    onAdd={(title) =>
                      create(null, undefined, title, week, date)
                    }
                    onPasteTasks={(text) => pasteTasks(text, null, week, date)}
                    {...{
                      toggle,
                      open,
                      draggedIds,
                      imageTaskIds,
                      hideCompleted,
                    }}
                    plan={dropPlan}
                  />
                ))}
                <div className="weekend">
                  {dates.slice(5).map((date) => (
                    <TaskSection
                      key={date}
                      week={week}
                      date={date}
                      tasks={tasks}
                      onAdd={(title) =>
                        create(null, undefined, title, week, date)
                      }
                      onPasteTasks={(text) =>
                        pasteTasks(text, null, week, date)
                      }
                      {...{
                        toggle,
                        open,
                        draggedIds,
                        imageTaskIds,
                        hideCompleted,
                      }}
                      plan={dropPlan}
                    />
                  ))}
                </div>
              </div>
              <TaskSection
                week="someday"
                someday
                tasks={tasks}
                onAdd={(title) => create(null, undefined, title, 'someday')}
                onPasteTasks={(text) => pasteTasks(text, null, 'someday')}
                {...{ toggle, open, draggedIds, imageTaskIds, hideCompleted }}
                plan={dropPlan}
              />
            </>
          )}
          <DragOverlay
            dropAnimation={
              reducedMotion
                ? null
                : { duration: 160, easing: 'cubic-bezier(.2,.8,.2,1)' }
            }
          >
            {dragged && (
              <div
                className={cn(
                  'drag-preview text-base leading-[1.45] bg-popover text-foreground border-0 rounded-[4px] py-2.75 px-3.5 shadow-[0_10px_32px_#0007] max-w-160 cursor-grabbing flex items-center gap-3',
                )}
              >
                <CheckboxMark checked={Boolean(dragged.completedAt)} />
                <span className={cn('whitespace-pre-wrap')}>
                  {dragged.title}
                </span>
                {draggedIds.size > 1 && (
                  <span
                    className={cn(
                      'drag-subtasks ml-auto text-muted-foreground text-xs whitespace-nowrap',
                    )}
                  >
                    {draggedIds.size} tasks
                  </span>
                )}
              </div>
            )}
          </DragOverlay>
        </DndContext>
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
            className={cn(
              'task-drawer flex flex-col bg-popover w-[min(560px,_calc(100vw_-_48px))] max-w-none max-h-[min(720px,_calc(100dvh_-_80px))] top-[50%] left-[50%] [translate:-50%_-50%] my-0 mx-0 py-0 px-0 border-0 rounded-[12px] ring-0 gap-0 shadow-[0_20px_80px_#0006] outline-none overflow-hidden animate-none [transition:opacity_150ms_ease,_scale_150ms_ease,_translate_180ms_ease] data-starting-style:opacity-0 data-starting-style:scale-98 data-ending-style:opacity-0 data-ending-style:scale-98 [&_textarea]:outline-none [&_textarea]:border-0 [&_textarea]:shadow-none [&_textarea:focus]:outline-none [&_textarea:focus]:border-0 [&_textarea:focus]:shadow-none [&_textarea:focus-visible]:outline-none [&_textarea:focus-visible]:border-0 [&_textarea:focus-visible]:shadow-none [&_.subtask-title:focus-visible]:outline-none [&_.subtask-title:focus-visible]:shadow-none [&_.subtask-title:focus-visible]:underline [&_.subtask-title:focus-visible]:underline-offset-4 [&_.subtask-title:focus-visible]:decoration-primary/60 max-[700px]:top-auto max-[700px]:bottom-0 max-[700px]:left-0 max-[700px]:[translate:0_0] max-[700px]:w-full max-[700px]:max-h-[90dvh] max-[700px]:rounded-t-[16px] max-[700px]:rounded-b-none max-[700px]:data-starting-style:[translate:0_30px] max-[700px]:data-starting-style:scale-100 max-[700px]:data-ending-style:[translate:0_30px] max-[700px]:data-ending-style:scale-100 sm:max-w-none data-open:animate-none data-closed:animate-none',
            )}
          >
            {current && (
              <>
                <div
                  className={cn(
                    'drawer-grip hidden w-7.5 h-0.75 bg-muted-foreground/30 rounded-[3px] mt-2.5 mr-auto mb-0 ml-auto max-[700px]:block',
                  )}
                  aria-hidden="true"
                />
                <DialogTitle className={cn('sr-only')}>Edit task</DialogTitle>
                <DialogDescription className={cn('sr-only')}>
                  Edit title, notes, date and subtasks. Changes save
                  automatically.
                </DialogDescription>
                <div
                  className={cn(
                    'drawer-top flex items-center justify-between gap-1.5 pt-2.5 pr-4 pb-2.5 pl-5 max-[700px]:pt-2.25 max-[700px]:pr-4 max-[700px]:pb-3.25 max-[700px]:pl-4',
                  )}
                >
                  {current.parentId && (
                    <button
                      className="back-to-task"
                      onClick={() => open(current.parentId!)}
                    >
                      <ChevronLeft size={16} /> Back
                    </button>
                  )}
                  <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                    <PopoverTrigger
                      disabled={Boolean(current.parentId)}
                      title={
                        current.parentId
                          ? 'Subtasks follow their parent’s date'
                          : undefined
                      }
                      className={cn(
                        'date-trigger disabled:cursor-default disabled:opacity-60 inline-flex items-center gap-2 text-sm text-muted-foreground py-1.5 px-0',
                      )}
                    >
                      <CalendarDays size={17} />
                      {current.assignedDate
                        ? parseDate(current.assignedDate).toLocaleDateString(
                            'en',
                            {
                              weekday: 'short',
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            },
                          )
                        : 'Someday'}
                    </PopoverTrigger>
                    <PopoverContent
                      className={cn(
                        'date-picker [&[data-slot=popover-content]]:bg-popover [&[data-slot=popover-content]]:border [&[data-slot=popover-content]]:border-border [&[data-slot=popover-content]]:shadow-[0_12px_40px_#0007] [&[data-slot=popover-content]]:outline-none [&[data-slot=popover-content]]:[--color-background:var(--color-popover)] [&_[data-slot=calendar]]:text-sm [&_[data-slot=calendar]_button]:text-sm [&_[data-selected-single=true]]:bg-primary [&_[data-selected-single=true]]:text-primary-foreground w-auto p-2',
                      )}
                      align="start"
                    >
                      <Calendar
                        mode="single"
                        weekStartsOn={1}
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
                          Move to Someday
                        </Button>
                      )}
                    </PopoverContent>
                  </Popover>
                  <div
                    className={cn('drawer-toolbar ml-auto flex items-center')}
                  >
                    <div
                      className={cn('drawer-actions flex items-center gap-0.5')}
                    >
                      <button
                        className={cn(
                          'quiet-button w-8 h-8 flex items-center justify-center text-muted-foreground rounded-[4px] hover:bg-accent hover:text-foreground delete-task hover:text-[#ef9b9b]',
                        )}
                        onClick={() => setConfirmDelete(true)}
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
                          className={cn(
                            'move-menu w-48 gap-0 p-1.5 [&[data-slot=popover-content]]:bg-popover [&[data-slot=popover-content]]:border [&[data-slot=popover-content]]:border-border [&[data-slot=popover-content]]:shadow-[0_12px_40px_#0007] [&[data-slot=popover-content]]:outline-none [&[data-slot=popover-content]]:[--color-background:var(--color-popover)] [&_button]:text-sm [&_button]:text-left [&_button]:pt-2 [&_button]:pr-2 [&_button]:pb-2 [&_button]:pl-2 [&_button]:rounded-[4px] [&_button:not(:disabled):hover]:bg-accent [&_button:disabled]:cursor-default [&_button]:transition-colors [&_button:active]:scale-[0.98]',
                          )}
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
                                  open(
                                    copy(latest, latest.parentId, latest.id),
                                  );
                                }
                              });
                            }}
                          >
                            Duplicate
                          </button>
                          {selectionOrder.length > 0 && (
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
                                    tasks.filter(
                                      (t) => t.week === current.week,
                                    ),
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
                <div
                  className={cn(
                    'drawer-scroll min-h-0 pt-0 pr-5 pb-2 pl-5 overflow-auto max-[700px]:pt-0 max-[700px]:pr-4 max-[700px]:pb-3.75 max-[700px]:pl-4',
                  )}
                >
                  <div
                    className={cn(
                      'drawer-title-row flex items-start gap-0 pb-0 [&_.complete-hitbox]:h-9 [&_.complete-hitbox]:min-w-8 [&_.complete-hitbox]:w-8 [&_.completion-date]:mt-1.5 max-[700px]:[&_.completion-date]:mt-1.25',
                    )}
                  >
                    <AutoText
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
                    key={current.id + '-notes'}
                    enterSaves={false}
                    className={cn(
                      'notes-input ml-8 w-[calc(100%-2rem)] min-h-10 py-2 text-[15px] leading-6 text-foreground/75 outline-none placeholder:text-muted-foreground/75 max-[700px]:text-base',
                    )}
                    value={current.notes}
                    onCommit={(notes) => patch(current.id, { notes })}
                    aria-label="Task notes"
                    placeholder="Add a few notes…"
                    maxLength={20000}
                  />
                  {!current.parentId && (
                    <SubtaskOutline
                      key={current.id}
                      tasks={tasks}
                      parent={current}
                      toggle={toggle}
                      open={open}
                      remove={remove}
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
                    <TaskImages
                      key={current.id + '-images'}
                      taskId={current.id}
                    />
                  </div>
                </div>
                <SelectionToolbar inline />
                {confirmDelete && (
                  <div
                    className={cn(
                      'delete-confirm flex items-center gap-4 py-3 px-6 bg-[#332326] text-sm [&_p]:flex-1 [&_p]:mt-0 [&_p]:mr-0 [&_p]:mb-0 [&_p]:ml-0 [&_button]:pt-2 [&_button]:pr-0 [&_button]:pb-2 [&_button]:pl-0 max-[700px]:pt-2.5 max-[700px]:pr-4 max-[700px]:pb-2.5 max-[700px]:pl-4 max-[700px]:gap-3',
                    )}
                    role="alert"
                  >
                    <p>
                      Delete this task
                      {children(tasks, current.id).length
                        ? ' and its subtasks'
                        : ''}
                      ?
                    </p>
                    <button onClick={() => setConfirmDelete(false)}>
                      Keep
                    </button>
                    <button
                      className={cn('confirm-delete text-[#ffaaaa]')}
                      onClick={() => {
                        remove(current.id);
                        select(null);
                        setConfirmDelete(false);
                      }}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </>
            )}
          </DialogContent>
        </Dialog>
      </main>
    </TaskSelectionContext.Provider>
  );
}
