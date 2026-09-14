'use client';
import { cn } from '@/lib/utils';
/* oxlint-disable next/no-html-link-for-pages -- Sites authentication requires top-level navigation, not Next client routing. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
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
  type KeyboardCoordinateGetter,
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
  Check,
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
import { Calendar } from '@/components/ui/calendar';
import { Button } from '@/components/ui/button';
import { TaskEditor as AutoText } from '@/components/task-editor';
import {
  Complete,
  CompletionDate,
  TaskInput,
  TaskSection,
} from '@/components/task-list';
import { projectDrop, type DropPlan } from '@/lib/task-tree';
import { authClient } from '@/lib/auth-client';

function haptic() {
    if (window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      navigator.vibrate?.(10);
}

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
function SignIn({ refresh }: { refresh: () => void }) {
  const [signup, setSignup] = useState(false),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  return (
    <main
      className={cn(
        'auth-shell min-h-dvh grid place-items-center py-7.5 px-7.5',
      )}
    >
      <div
        className={cn(
          'auth-card w-full max-w-92.5 mt-[-6vh] [&_h1]:text-[34px] [&_h1]:leading-[1.25] [&_h1]:font-semibold [&_h1]:tracking-[-1.1px] [&_h1]:max-w-87.5 [&_h1]:mt-0 [&_h1]:mr-0 [&_h1]:mb-0 [&_h1]:ml-0 [&>p]:text-[#92929c] [&>p]:text-sm [&>p]:mt-3.75 [&>p]:mr-0 [&>p]:mb-8.75 [&>p]:ml-0 [&_form]:grid [&_form]:gap-5 [&_label]:grid [&_label]:gap-2.5 [&_label]:text-sm [&_label]:text-[#b7b7c0] [&_input]:w-full [&_input]:bg-[#161619] [&_input]:border [&_input]:border-[#303037] [&_input]:rounded-[7px] [&_input]:pt-3.25 [&_input]:pr-3.75 [&_input]:pb-3.25 [&_input]:pl-3.75 [&_input]:text-base [&_input:focus-visible]:border-b-[#74747e]',
        )}
      >
        <span
          className={cn(
            'auth-mark border border-[#585860] w-11 h-11 flex items-center justify-center rounded-full mb-7.5 text-primary',
          )}
          aria-hidden="true"
        >
          <Check size={23} />
        </span>
        <h1>
          {signup ? 'Your week starts here.' : 'A little space for your week.'}
        </h1>
        <p>
          {signup
            ? 'Create your personal account.'
            : 'Sign in to pick up where you left off.'}
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            try {
              const result = signup
                ? await authClient.signUp.email({
                    email,
                    password,
                    name: email.split('@')[0],
                  })
                : await authClient.signIn.email({ email, password });
              if (result.error)
                setError(
                  result.error.message || 'Could not sign in. Try again.',
                );
              else refresh();
            } catch {
              setError('Could not connect. Please try again.');
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Email
            <input
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete={signup ? 'new-password' : 'current-password'}
              minLength={8}
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          {error && (
            <p
              role="alert"
              className={cn(
                'auth-error text-[#f0a3a3] text-sm my-0 mx-0 leading-[1.6]',
              )}
            >
              {error}
              {error.startsWith('Verify your owner email') && (
                <>
                  <br />
                  <a
                    href="/signin-with-chatgpt?return_to=%2F"
                    target="_top"
                    className={cn('underline')}
                  >
                    Verify with ChatGPT
                  </a>
                </>
              )}
            </p>
          )}
          <button
            className={cn(
              'primary-button bg-[#e6e6eb] text-[#17171a] rounded-[7px] min-h-12 font-semibold text-[15px] flex items-center justify-center mt-1.25 hover:text-black hover:bg-white',
            )}
            disabled={busy}
          >
            {busy ? (
              <LoaderCircle size={18} className={cn('spin animate-spin')} />
            ) : signup ? (
              'Create account'
            ) : (
              'Sign in'
            )}
          </button>
        </form>
        <button
          className={cn(
            'auth-switch block text-[13px] text-[#aaaab4] mt-6.25 mr-auto mb-0 ml-auto py-2 px-0',
          )}
          onClick={() => {
            setSignup(!signup);
            setError('');
          }}
        >
          {signup
            ? 'Already have an account? Sign in'
            : 'First time here? Create account'}
        </button>
      </div>
    </main>
  );
}
export default function Page() {
  const { data: session, isPending, refetch } = authClient.useSession();
  if (isPending)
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
      {session ? (
        <Planner
          email={session.user.email}
          signOut={async () => {
            await authClient.signOut();
            void refetch();
          }}
        />
      ) : (
        <SignIn refresh={refetch} />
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
    { tasks, create, patch, remove, loading, error } = planner;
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
    [calendarOpen, setCalendarOpen] = useState(false),
    [confirmDelete, setConfirmDelete] = useState(false);
  const current = tasks.find((t) => t.id === selected),
    dragged = tasks.find((t) => t.id === active);
  const indentWidth = () =>
    typeof window !== 'undefined' && window.innerWidth < 700 ? 22 : 28;
  const keyboardCoordinates: KeyboardCoordinateGetter = (event, args) => {
    if (event.code === 'ArrowRight' || event.code === 'ArrowLeft') {
      event.preventDefault();
      return {
        ...args.currentCoordinates,
        x:
          args.currentCoordinates.x +
          (event.code === 'ArrowRight' ? indentWidth() : -indentWidth()),
      };
    }
    const next = sortableKeyboardCoordinates(event, args);
    return next ? { ...next, x: args.currentCoordinates.x } : undefined;
  };
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: keyboardCoordinates }),
  );
  const draggedIds = new Set(
    active ? descendants(tasks, active).map((t) => t.id) : [],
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
    const rows = valid.filter((c) => !String(c.id).startsWith('section:'));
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
            description: 'Read the current weekly tasks and Some day list.',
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
      ...(target === 'someday' ? { assignedDate: null } : {}),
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
    return projectDrop(
      tasks,
      String(event.active.id),
      String(event.over.id),
      after,
      event.delta.x,
      indentWidth(),
    );
  }
  function dragEnd(event: DragEndEvent) {
    const destination = projection(event);
    const task = tasks.find((t) => t.id === event.active.id);
    setActive(null);
    setDropPlan(null);
    if (task && destination)
      move(task, destination.week, destination.parentId, destination.position);
  }
  function assignDate(value: string) {
    if (!current || current.completedAt) return;
    haptic();
    setOptionsOpen(false);
    setCalendarOpen(false);
    if (!value) {
      patch(current.id, { assignedDate: null });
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
    <main
      className={cn(
        'planner-shell max-w-192 pt-9.5 pr-8 pb-6.5 pl-8 min-h-dvh max-[700px]:pt-5.75 max-[700px]:pr-4.5 max-[700px]:pb-4.5 max-[700px]:pl-4.5 mx-auto w-full',
      )}
    >
      <header
        className={cn(
          'week-header gap-6 mb-7.5 min-h-10.5 max-[700px]:gap-2.5 max-[700px]:mb-6 max-[700px]:min-h-8.5 flex items-center justify-between',
        )}
      >
        <div
          className={cn(
            'week-heading [&_h1]:text-[32px] [&_h1]:leading-[1.15] [&_h1]:mt-0 [&_h1]:mr-0 [&_h1]:mb-0 [&_h1]:ml-0 [&_h1]:tracking-[-1.35px] [&_h1]:font-[650] [&_p]:text-sm [&_p]:text-[#93939b] [&_p]:mt-0 [&_p]:mr-0 [&_p]:mb-0 [&_p]:ml-0 [&_p]:whitespace-nowrap max-[700px]:gap-2 max-[700px]:flex-col max-[700px]:[&_h1]:text-[28px] max-[700px]:[&_h1]:tracking-[-1.1px] max-[700px]:[&_p]:text-xs flex items-baseline gap-4',
          )}
        >
          <h1 className={cn('font-semibold tracking-tight')}>
            W-{weekNumber(week)}
          </h1>
          <p>{weekRange(week)}</p>
        </div>
        <nav
          className={cn(
            'week-navigation flex items-center gap-1 [&>.icon-button]:bg-[#19191c] [&_.today-button]:w-auto [&_.today-button]:min-w-17.5 [&_.today-button]:pt-0 [&_.today-button]:pr-2.25 [&_.today-button]:pb-0 [&_.today-button]:pl-2.25 [&_.today-button]:mr-1.25 [&_.today-button]:rounded-[10px] [&_.today-button]:gap-1.5 [&_.today-button]:text-[#aaaab3] max-[700px]:gap-0.75',
          )}
          aria-label="Week navigation"
        >
          <button
            className={cn(
              `icon-button inline-flex items-center justify-center rounded-full w-9 h-9 text-[#b4b4ba] [transition:background_0.12s] hover:bg-[#1c1c20] hover:text-white max-[700px]:w-8 max-[700px]:h-8 today-button [&_span]:text-[11px] [&_span]:font-[550] [&_span]:tabular-nums [&_span]:whitespace-nowrap [&.is-current]:text-primary ${week === runningWeek ? 'is-current' : ''}`,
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
              'icon-button inline-flex items-center justify-center rounded-full w-9 h-9 text-[#b4b4ba] [transition:background_0.12s] hover:bg-[#1c1c20] hover:text-white max-[700px]:w-8 max-[700px]:h-8',
            )}
            aria-label="Previous week"
            onClick={() => navigate(shiftWeek(week, -1))}
          >
            <ChevronLeft size={21} />
          </button>
          <button
            className={cn(
              'icon-button inline-flex items-center justify-center rounded-full w-9 h-9 text-[#b4b4ba] [transition:background_0.12s] hover:bg-[#1c1c20] hover:text-white max-[700px]:w-8 max-[700px]:h-8',
            )}
            aria-label="Next week"
            onClick={() => navigate(shiftWeek(week, 1))}
          >
            <ChevronRight size={21} />
          </button>
          <Popover>
            <PopoverTrigger
              className={cn(
                'icon-button inline-flex items-center justify-center rounded-full w-9 h-9 text-[#b4b4ba] [transition:background_0.12s] hover:bg-[#1c1c20] hover:text-white max-[700px]:w-8 max-[700px]:h-8 account-button ml-3.25 max-[700px]:ml-1.25',
              )}
              aria-label="Account"
            >
              <UserRound size={19} />
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className={cn(
                'account-menu [&[data-slot=popover-content]]:bg-[#222226] [&[data-slot=popover-content]]:border [&[data-slot=popover-content]]:border-[#393940] [&[data-slot=popover-content]]:shadow-[0_12px_40px_#0007] [&[data-slot=popover-content]]:outline-none [&[data-slot=popover-content]]:[--color-background:#222226] w-max max-w-[calc(100vw_-_32px)] gap-3 py-3.5 px-3.5 [&_span]:text-[13px] [&_span]:text-[#adadb6] [&_span]:wrap-anywhere [&_button]:text-sm [&_button]:text-left',
              )}
            >
              <span>{email}</span>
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
            <TaskSection
              week={week}
              tasks={tasks.filter((t) => t.week === week)}
              onAdd={(title) => create(null, undefined, title, week)}
              {...{ toggle, open, draggedIds }}
              plan={dropPlan}
            />
            <TaskSection
              week="someday"
              someday
              tasks={tasks.filter((t) => t.week === 'someday')}
              onAdd={(title) => create(null, undefined, title, 'someday')}
              {...{ toggle, open, draggedIds }}
              plan={dropPlan}
            />
          </>
        )}
        <DragOverlay
          dropAnimation={{ duration: 160, easing: 'cubic-bezier(.2,.8,.2,1)' }}
        >
          {dragged && (
            <div
              className={cn(
                'drag-preview text-base leading-[1.45] bg-[#1c1c20eb] text-[#f1f1f4] border-0 rounded-[5px] py-2.75 px-3.5 shadow-[0_10px_32px_#0007] max-w-160 cursor-grabbing flex items-center gap-3',
              )}
            >
              <span
                className={cn(
                  `check-preview w-4.5 h-4.5 shrink-0 border border-[#65656d] rounded-[5px] bg-[#0b0b0d] shadow-[inset_0_1px_1px_#ffffff08] [transition:background_150ms_ease,_border-color_150ms_ease,_transform_150ms_ease] [&.checked]:bg-[#dddde3] [&.checked]:border-[#dddde3] [&.checked]:text-[#202024] [&.checked]:shadow-[0_1px_3px_#0004] max-[700px]:w-4.5 max-[700px]:h-4.5 inline-flex items-center justify-center ${dragged.completedAt ? 'checked' : ''}`,
                )}
                aria-hidden="true"
              >
                {dragged.completedAt && <Check size={12} strokeWidth={2.5} />}
              </span>
              <span className={cn('whitespace-pre-wrap')}>{dragged.title}</span>
              {draggedIds.size > 1 && (
                <span
                  className={cn(
                    'drag-subtasks ml-auto text-[#a1a1ab] text-xs whitespace-nowrap',
                  )}
                >
                  {draggedIds.size - 1} subtasks
                </span>
              )}
            </div>
          )}
        </DragOverlay>
      </DndContext>
      <Dialog
        open={!!current}
        onOpenChange={(value) => {
          if (!value) select(null);
        }}
      >
        <DialogContent
          showCloseButton={false}
          className={cn(
            'task-drawer flex flex-col bg-[#1c1c1f] w-[min(640px,_calc(100vw_-_48px))] max-w-none max-h-[min(720px,_calc(100dvh_-_80px))] top-[50%] left-[50%] [translate:-50%_-50%] my-0 mx-0 py-0 px-0 border-0 rounded-[24px] gap-0 shadow-[0_20px_80px_#0006] outline-none overflow-hidden animate-none [transition:opacity_150ms_ease,_scale_150ms_ease,_translate_180ms_ease] data-starting-style:opacity-0 data-starting-style:scale-98 data-ending-style:opacity-0 data-ending-style:scale-98 [&_textarea]:outline-none [&_textarea]:border-0 [&_textarea]:shadow-none [&_textarea:focus]:outline-none [&_textarea:focus]:border-0 [&_textarea:focus]:shadow-none [&_textarea:focus-visible]:outline-none [&_textarea:focus-visible]:border-0 [&_textarea:focus-visible]:shadow-none [&_.subtask-title:focus-visible]:outline-none [&_.subtask-title:focus-visible]:shadow-none [&_.subtask-title:focus-visible]:underline [&_.subtask-title:focus-visible]:underline-offset-4 [&_.subtask-title:focus-visible]:decoration-[#85858e] max-[700px]:top-auto max-[700px]:bottom-0 max-[700px]:left-0 max-[700px]:[translate:0_0] max-[700px]:w-full max-[700px]:max-h-[90dvh] max-[700px]:rounded-t-[20px] max-[700px]:rounded-b-none max-[700px]:data-starting-style:[translate:0_30px] max-[700px]:data-starting-style:scale-100 max-[700px]:data-ending-style:[translate:0_30px] max-[700px]:data-ending-style:scale-100 sm:max-w-none data-open:animate-none data-closed:animate-none',
          )}
        >
          {current && (
            <>
              <div
                className={cn(
                  'drawer-grip hidden w-7.5 h-0.75 bg-[#4d4d55] rounded-[3px] mt-2.5 mr-auto mb-0 ml-auto max-[700px]:block',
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
                  'drawer-top flex items-center justify-between gap-3 pt-5 pr-6 pb-5.5 pl-6 max-[700px]:pt-2.25 max-[700px]:pr-4.5 max-[700px]:pb-3.25 max-[700px]:pl-4.5',
                )}
              >
                <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                  <PopoverTrigger
                    disabled={Boolean(current.completedAt)}
                    title={current.completedAt ? "Reopen this task to change its date" : undefined}
                    className={cn(
                      'date-trigger disabled:cursor-default disabled:opacity-60 inline-flex items-center gap-2 text-sm text-[#b6b6bf] py-1.5 px-0',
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
                      : 'Assign a date'}
                  </PopoverTrigger>
                  <PopoverContent
                    className={cn(
                      'date-picker [&[data-slot=popover-content]]:bg-[#222226] [&[data-slot=popover-content]]:border [&[data-slot=popover-content]]:border-[#393940] [&[data-slot=popover-content]]:shadow-[0_12px_40px_#0007] [&[data-slot=popover-content]]:outline-none [&[data-slot=popover-content]]:[--color-background:#222226] [&_[data-slot=calendar]]:text-sm [&_[data-slot=calendar]_button]:text-sm [&_[data-selected-single=true]]:bg-[#8a95ff] [&_[data-selected-single=true]]:text-[#101221] w-auto p-2',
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
                        today: 'rounded-md [&_button]:text-primary [&_button]:font-semibold [&_button]:bg-primary/10 [&_button[data-selected-single=true]]:bg-primary [&_button[data-selected-single=true]]:text-primary-foreground',
                      }}
                    />
                    {current.assignedDate && (
                      <Button variant="ghost" onClick={() => assignDate('')}>
                        Remove date
                      </Button>
                    )}
                  </PopoverContent>
                </Popover>
                <button
                  className={cn(
                    'icon-button inline-flex items-center justify-center rounded-full w-9 h-9 text-[#b4b4ba] [transition:background_0.12s] hover:bg-[#1c1c20] hover:text-white max-[700px]:w-8 max-[700px]:h-8',
                  )}
                  aria-label="Close task details"
                  onClick={() => select(null)}
                >
                  <X size={20} />
                </button>
              </div>
              <div
                className={cn(
                  'drawer-scroll min-h-0 pt-0 pr-7 pb-5 pl-7 overflow-auto max-[700px]:pt-0 max-[700px]:pr-5 max-[700px]:pb-3.75 max-[700px]:pl-5',
                )}
              >
                <div
                  className={cn(
                    'drawer-title-row flex items-start gap-1 pb-2.5 [&_.complete-hitbox]:h-9 [&_.complete-hitbox]:min-w-7.5 [&_.complete-hitbox]:w-7.5 [&_.complete-hitbox]:pr-2.25 [&_.completion-date]:mt-1.5 max-[700px]:[&_.completion-date]:mt-1.25',
                  )}
                >
                  <Complete task={current} toggle={() => toggle(current)} />
                  <AutoText
                    key={current.id + '-title'}
                    value={current.title}
                    onCommit={(title) => patch(current.id, { title })}
                    className={cn(
                      current.completedAt && 'line-through text-[#888893] decoration-[#70707a]',
                      'drawer-title transition-colors duration-150 flex-1 w-full text-[25px] font-medium leading-[1.4] py-0 px-0 tracking-[-0.5px] outline-none max-[700px]:text-[22px]',
                    )}
                    placeholder="Untitled task"
                    aria-label="Edit task title"
                    maxLength={500}
                  />
                  <CompletionDate task={current} />
                </div>
                <AutoText
                  key={current.id + '-notes'}
                  enterSaves={false}
                  className={cn(
                    'notes-input w-full text-base leading-[1.65] py-4.5 px-0 min-h-19.75 text-[#b9b9c2] outline-none placeholder:text-[#8c8c96] max-[700px]:min-h-17.5 max-[700px]:pt-4 max-[700px]:pr-0 max-[700px]:pb-4 max-[700px]:pl-0',
                  )}
                  value={current.notes}
                  onCommit={(notes) => patch(current.id, { notes })}
                  aria-label="Task notes"
                  placeholder="Add a few notes…"
                  maxLength={20000}
                />
                <div
                  className={cn(
                    'drawer-subtasks',
                  )}
                >
                  {children(tasks, current.id).map((child) => (
                    <div
                      className={cn(
                        'drawer-subtask flex items-start -mx-2 px-2 rounded-md hover:bg-[#252529] min-h-10.5 gap-0 [&_.complete-hitbox]:h-10.5 [&:hover_.subtask-delete]:opacity-100',
                      )}
                      key={child.id}
                    >
                      <Complete task={child} toggle={() => toggle(child)} />
                      <button
                        className={cn(
                          `subtask-title flex-1 min-w-0 text-left text-[15px] leading-[1.45] pt-2.5 pr-0.75 pb-2.5 pl-0 whitespace-pre-wrap wrap-anywhere ${child.completedAt ? 'struck line-through text-[#888893]' : ''}`,
                        )}
                        onClick={() => open(child.id)}
                      >
                        {child.title || 'Untitled subtask'}
                      </button>
                      <button
                        className={cn(
                          'subtask-delete flex items-center justify-center h-10.5 w-7.5 text-[#8e8e99] opacity-0 focus-visible:opacity-100 max-[700px]:opacity-100 max-[700px]:w-6.75',
                        )}
                        aria-label={`Delete subtask ${child.title}`}
                        onClick={() => remove(child.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                      <CompletionDate task={child} />
                    </div>
                  ))}
                  <TaskInput
                    key={current.id}
                    label="New subtask"
                    placeholder="Add a subtask…"
                    onAdd={(title) => {
                      patch(current.id, { collapsed: 0 });
                      create(current.id, undefined, title);
                    }}
                  />
                </div>
              </div>
              <div
                className={cn(
                  'drawer-footer flex items-center justify-between pt-3 pr-6.25 pb-4.5 pl-6.25 pb-[max(18px,_env(safe-area-inset-bottom))]  [&>span]:text-xs [&>span]:text-[#9999a3] max-[700px]:pt-2.25 max-[700px]:pr-4 max-[700px]:pb-3.75 max-[700px]:pl-4 max-[700px]:pb-[max(15px,_env(safe-area-inset-bottom))]',
                )}
              >
                <div className={cn('drawer-actions flex items-center gap-2')}>
                  <button
                    className={cn(
                      'quiet-button w-8 h-8 flex items-center justify-center text-[#9999a4] rounded-[4px] hover:bg-[#2d2d35] hover:text-[#eee] delete-task hover:text-[#ef9b9b]',
                    )}
                    onClick={() => setConfirmDelete(true)}
                    aria-label="Delete task"
                  >
                    <Trash2 size={17} />
                  </button>
                  <Popover open={optionsOpen} onOpenChange={setOptionsOpen}>
                    <PopoverTrigger
                      className={cn(
                        'quiet-button w-8 h-8 flex items-center justify-center text-[#9999a4] rounded-[4px] hover:bg-[#2d2d35] hover:text-[#eee] move-trigger',
                      )}
                      aria-label="More task options"
                    >
                      <MoreHorizontal size={19} />
                    </PopoverTrigger>
                    <PopoverContent side="top" align="start"
                      className={cn(
                        'move-menu w-48 gap-0 p-1.5 [&[data-slot=popover-content]]:bg-[#222226] [&[data-slot=popover-content]]:border [&[data-slot=popover-content]]:border-[#393940] [&[data-slot=popover-content]]:shadow-[0_12px_40px_#0007] [&[data-slot=popover-content]]:outline-none [&[data-slot=popover-content]]:[--color-background:#222226] [&_button]:text-sm [&_button]:text-left [&_button]:pt-2 [&_button]:pr-2 [&_button]:pb-2 [&_button]:pl-2 [&_button]:rounded-[4px] [&_button:not(:disabled):hover]:bg-[#33333b] [&_button:disabled]:cursor-default [&_button]:transition-colors [&_button:active]:scale-[0.98]',
                      )}
                    >
                      <button disabled={Boolean(current.completedAt)} onClick={() => {
                        const tomorrow = new Date();
                        tomorrow.setDate(tomorrow.getDate() + 1);
                        assignDate(dateKey(tomorrow));
                      }}>Tomorrow</button>
                      <button disabled={Boolean(current.completedAt)} onClick={() => assignDate(shiftWeek(monday(), 1))}>Next week</button>
                      <button disabled={Boolean(current.completedAt)} onClick={() => {
                        haptic();
                        move(current, 'someday');
                        setOptionsOpen(false);
                        select(null);
                        toast('Moved to Some day.');
                      }}>Some day</button>
                      <button onClick={() => {
                        const source = planner.tasksRef.current;
                        const copy = (task: Task, parentId: string | null, afterId?: string): string => {
                          const id = create(parentId, afterId, task.title, task.week);
                          patch(id, { notes: task.notes, assignedDate: task.assignedDate });
                          for (const child of children(source, task.id)) copy(child, id);
                          return id;
                        };
                        const latest = source.find(t => t.id === current.id);
                        if (latest) { haptic(); open(copy(latest, latest.parentId, latest.id)); }
                      }}>Duplicate</button>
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
              {confirmDelete && (
                <div
                  className={cn(
                    'delete-confirm flex items-center gap-4 py-3 px-6 bg-[#332326] text-sm [&_p]:flex-1 [&_p]:mt-0 [&_p]:mr-0 [&_p]:mb-0 [&_p]:ml-0 [&_button]:pt-2 [&_button]:pr-0 [&_button]:pb-2 [&_button]:pl-0 max-[700px]:pt-2.5 max-[700px]:pr-4.5 max-[700px]:pb-2.5 max-[700px]:pl-4.5 max-[700px]:gap-3',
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
                  <button onClick={() => setConfirmDelete(false)}>Keep</button>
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
  );
}
