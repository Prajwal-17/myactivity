'use client';
/* oxlint-disable next/no-html-link-for-pages -- Sites authentication requires top-level navigation, not Next client routing. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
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
  Check,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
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
    <main className="auth-shell">
      <div className="auth-card">
        <span className="auth-mark" aria-hidden="true">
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
            <p role="alert" className="auth-error">
              {error}
              {error.startsWith('Verify your owner email') && (
                <>
                  <br />
                  <a
                    href="/signin-with-chatgpt?return_to=%2F"
                    target="_top"
                    className="underline"
                  >
                    Verify with ChatGPT
                  </a>
                </>
              )}
            </p>
          )}
          <button className="primary-button" disabled={busy}>
            {busy ? (
              <LoaderCircle size={18} className="spin" />
            ) : signup ? (
              'Create account'
            ) : (
              'Sign in'
            )}
          </button>
        </form>
        <button
          className="auth-switch"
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
      <main className="loading-screen" aria-label="Opening your planner">
        <LoaderCircle className="spin" size={22} />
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
    </MotionConfig>
  );
}
function Planner({ email, signOut }: { email: string; signOut: () => void }) {
  const { week, selected, setWeek, select } = useUI();
  const planner = usePlanner(week),
    { tasks, create, patch, remove, loading, saving, error } = planner;
  const [notice, setNotice] = useState(''),
    [active, setActive] = useState<string | null>(null),
    [dropPlan, setDropPlan] = useState<DropPlan | null>(null),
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
    (t: Task) =>
      patch(t.id, {
        completed: !t.completedAt,
        completedDate: dateKey(new Date()),
      }),
    [patch],
  );
  const navigate = (value: string) => {
    if (planner.hasPending()) {
      setNotice('Your changes are still saving. Try again in a moment.');
      return;
    }
    setWeek(value);
  };
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  const open = (id: string) => {
    setConfirmDelete(false);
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
    if (!current) return;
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
      setNotice(
        `Moved to the week of ${parseDate(target).toLocaleDateString('en', { day: 'numeric', month: 'short' })}.`,
      );
    }
  }
  return (
    <main className="planner-shell mx-auto w-full">
      <header className="week-header flex items-center justify-between">
        <div className="week-heading flex items-baseline gap-4">
          <h1 className="font-semibold tracking-tight">W-{weekNumber(week)}</h1>
          <p>{weekRange(week)}</p>
        </div>
        <nav className="week-navigation" aria-label="Week navigation">
          <button
            className="icon-button"
            aria-label="Previous week"
            onClick={() => navigate(shiftWeek(week, -1))}
          >
            <ChevronLeft size={21} />
          </button>
          <button
            className={`icon-button today-button ${week === monday() ? 'is-current' : ''}`}
            aria-label="Go to today's week"
            title="Go to today's week"
            onClick={() => navigate(monday())}
          >
            <span className="today-calendar" aria-hidden="true">
              <CalendarIcon size={22} strokeWidth={1.6} />
              <span>{new Date().getDate()}</span>
            </span>
          </button>
          <button
            className="icon-button"
            aria-label="Next week"
            onClick={() => navigate(shiftWeek(week, 1))}
          >
            <ChevronRight size={21} />
          </button>
          <Popover>
            <PopoverTrigger
              className="icon-button account-button"
              aria-label="Account"
            >
              <UserRound size={19} />
            </PopoverTrigger>
            <PopoverContent align="end" className="account-menu">
              <span>{email}</span>
              <button
                onClick={() => {
                  if (planner.hasPending())
                    setNotice(
                      'Wait for your changes to save before signing out.',
                    );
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
        <div className="error-banner" role="alert">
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
          <div className="week-loading">
            <LoaderCircle size={19} className="spin" />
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
            <div className="drag-preview flex items-center gap-3">
              <span
                className={`check-preview ${dragged.completedAt ? 'checked' : ''}`}
                aria-hidden="true"
              >
                {dragged.completedAt && <Check size={12} strokeWidth={2.5} />}
              </span>
              <span className="whitespace-pre-wrap">{dragged.title}</span>
              {draggedIds.size > 1 && (
                <span className="drag-subtasks">
                  {draggedIds.size - 1} subtasks
                </span>
              )}
            </div>
          )}
        </DragOverlay>
      </DndContext>
      <footer className="planner-footer">
        <span className="save-status" aria-live="polite">
          {saving ? 'Saving…' : error ? 'Not saved' : ''}
        </span>
      </footer>
      <AnimatePresence>
        {notice && (
          <motion.output
            className="toast"
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {notice}
            <button aria-label="Dismiss" onClick={() => setNotice('')}>
              <X size={16} />
            </button>
          </motion.output>
        )}
      </AnimatePresence>
      <Sheet
        open={!!current}
        onOpenChange={(value) => {
          if (!value) select(null);
        }}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="task-drawer"
        >
          {current && (
            <>
              <div className="drawer-grip" aria-hidden="true" />
              <SheetTitle className="sr-only">Edit task</SheetTitle>
              <SheetDescription className="sr-only">
                Edit title, notes, date and subtasks. Changes save
                automatically.
              </SheetDescription>
              <div className="drawer-top">
                <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                  <PopoverTrigger className="date-trigger">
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
                    className="date-picker w-auto p-2"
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
                          : parseDate(week)
                      }
                      onSelect={(date) => {
                        if (date) assignDate(dateKey(date));
                      }}
                      className="bg-transparent [--cell-size:2.25rem]"
                    />
                    {current.assignedDate && (
                      <Button variant="ghost" onClick={() => assignDate('')}>
                        Remove date
                      </Button>
                    )}
                  </PopoverContent>
                </Popover>
                <button
                  className="icon-button"
                  aria-label="Close task details"
                  onClick={() => select(null)}
                >
                  <X size={20} />
                </button>
              </div>
              <div className="drawer-scroll">
                <div className="drawer-title-row">
                  <Complete task={current} toggle={() => toggle(current)} />
                  <AutoText
                    key={current.id + '-title'}
                    value={current.title}
                    onCommit={(title) => patch(current.id, { title })}
                    className="drawer-title"
                    placeholder="Untitled task"
                    aria-label="Edit task title"
                    maxLength={500}
                  />
                  <CompletionDate task={current} />
                </div>
                <AutoText
                  key={current.id + '-notes'}
                  enterSaves={false}
                  className="notes-input"
                  value={current.notes}
                  onCommit={(notes) => patch(current.id, { notes })}
                  aria-label="Task notes"
                  placeholder="Add a few notes…"
                  maxLength={20000}
                />
                <div className="drawer-subtasks">
                  {children(tasks, current.id).map((child) => (
                    <div className="drawer-subtask" key={child.id}>
                      <Complete task={child} toggle={() => toggle(child)} />
                      <button
                        className={`subtask-title ${child.completedAt ? 'struck' : ''}`}
                        onClick={() => open(child.id)}
                      >
                        {child.title || 'Untitled subtask'}
                      </button>
                      <button
                        className="subtask-delete"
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
              <div className="drawer-footer">
                <div className="drawer-actions">
                  <button
                    className="quiet-button delete-task"
                    onClick={() => setConfirmDelete(true)}
                    aria-label="Delete task"
                  >
                    <Trash2 size={17} />
                  </button>
                  <Popover>
                    <PopoverTrigger
                      className="quiet-button move-trigger"
                      aria-label="Move task"
                    >
                      <CalendarDays size={17} />
                    </PopoverTrigger>
                    <PopoverContent className="move-menu">
                      <button
                        onClick={() => {
                          move(current, week);
                          select(null);
                        }}
                      >
                        Move to this week
                      </button>
                      <button
                        onClick={() => {
                          move(current, shiftWeek(week, 1));
                          select(null);
                          setNotice('Moved to next week.');
                        }}
                      >
                        Move to next week
                      </button>
                      <button
                        onClick={() => {
                          move(current, 'someday');
                          select(null);
                        }}
                      >
                        Move to Some day
                      </button>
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
                <span>
                  {saving ? 'Saving…' : error ? 'Not saved' : ''}
                </span>
              </div>
              {confirmDelete && (
                <div className="delete-confirm" role="alert">
                  <p>
                    Delete this task
                    {children(tasks, current.id).length
                      ? ' and its subtasks'
                      : ''}
                    ?
                  </p>
                  <button onClick={() => setConfirmDelete(false)}>Keep</button>
                  <button
                    className="confirm-delete"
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
        </SheetContent>
      </Sheet>
    </main>
  );
}
