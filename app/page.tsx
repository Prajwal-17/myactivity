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
  useSensor,
  useSensors,
  useDroppable,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  StickyNote,
  Trash2,
  UserRound,
  X,
  ArrowDownLeft,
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
  colors,
  completionLabel,
  dateKey,
  descendants,
  flatten,
  monday,
  nextPosition,
  parseDate,
  shiftWeek,
  type Task,
  type TaskPatch,
} from '@/lib/tasks';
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
  const month = (d: Date) => d.toLocaleDateString('en', { month: 'long' });
  return `${start.getDate()}${start.getMonth() === end.getMonth() ? '' : ' ' + month(start)}–${end.getDate()} ${month(end)} ${end.getFullYear()}`;
}
function AutoText({
  value,
  onCommit,
  ...props
}: Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> & {
  value: string;
  onCommit: (v: string) => void;
}) {
  const [draft, setDraft] = useState(value),
    [source, setSource] = useState(value);
  const ref = useRef<HTMLTextAreaElement>(null),
    commit = useRef(onCommit),
    latest = useRef({ draft, value });
  useEffect(() => {
    commit.current = onCommit;
    latest.current = { draft, value };
  }, [onCommit, draft, value]);
  if (source !== value) {
    setSource(value);
    setDraft(value);
  }
  useEffect(() => {
    if (ref.current) {
      ref.current.style.height = '0px';
      ref.current.style.height = ref.current.scrollHeight + 'px';
    }
    if (draft === value) return;
    const timer = setTimeout(() => commit.current(draft), 350);
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('beforeunload', warn);
    };
  }, [draft, value]);
  useEffect(
    () => () => {
      const { draft, value } = latest.current;
      if (draft !== value) commit.current(draft);
    },
    [],
  );
  return (
    <textarea
      {...props}
      ref={ref}
      rows={1}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (draft !== value) onCommit(draft);
      }}
    />
  );
}
function Complete({ task, toggle }: { task: Task; toggle: () => void }) {
  return (
    <button
      className={`complete ${task.completedAt ? 'completed' : ''}`}
      onClick={toggle}
      aria-label={`${task.completedAt ? 'Reopen' : 'Complete'} ${task.title || 'task'}`}
      title={
        task.completedDate ? `Completed ${task.completedDate}` : 'Mark complete'
      }
    >
      {task.completedDate && (
        <span className="completion-date">
          {completionLabel(task.completedDate)}
        </span>
      )}
      <span className="check-circle">
        <Check size={14} strokeWidth={2.4} />
      </span>
    </button>
  );
}
function TaskRow({
  task,
  depth,
  all,
  patch,
  toggle,
  open,
}: {
  task: Task;
  depth: number;
  all: Task[];
  patch: (id: string, p: TaskPatch) => void;
  toggle: (t: Task) => void;
  open: (id: string) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });
  const nested = children(all, task.id);
  return (
    <div
      ref={setNodeRef}
      className={`task-row ${task.completedAt ? 'finished' : ''} ${isDragging ? 'dragging' : ''}`}
      style={
        {
          transform: CSS.Transform.toString(transform),
          transition,
          '--depth': Math.min(depth, 8),
        } as React.CSSProperties
      }
      data-task-id={task.id}
    >
      <div className="task-leading">
        {nested.length > 0 && (
          <button
            className="fold"
            aria-label={
              task.collapsed ? 'Expand subtasks' : 'Collapse subtasks'
            }
            onClick={() =>
              patch(task.id, { collapsed: task.collapsed ? 0 : 1 })
            }
          >
            <ChevronRight
              size={14}
              className={task.collapsed ? '' : 'expanded'}
            />
          </button>
        )}
      </div>
      <button
        className="task-body"
        {...attributes}
        {...listeners}
        onClick={() => open(task.id)}
        aria-label={`Open ${task.title || 'untitled task'}`}
      >
        {task.assignedDate && (
          <span
            className={`assigned-date ${task.assignedDate === dateKey(new Date()) ? 'today-date' : ''}`}
          >
            {completionLabel(task.assignedDate)}
          </span>
        )}
        <span className={`task-label color-${task.color}`}>
          {task.title || 'Untitled task'}
        </span>
        {task.notes && (
          <StickyNote
            size={13}
            className="note-indicator"
            aria-label="Has notes"
          />
        )}
        {nested.length > 0 && task.collapsed === 1 && (
          <span className="subtask-count">
            {nested.filter((t) => t.completedAt).length}/{nested.length}
          </span>
        )}
      </button>
      <Complete task={task} toggle={() => toggle(task)} />
    </div>
  );
}
function TaskInput({
  onAdd,
  label,
  placeholder,
  className = '',
}: {
  onAdd: (title: string) => void;
  label: string;
  placeholder: string;
  className?: string;
}) {
  const [value, setValue] = useState('');
  return (
    <form
      className={`task-input ${className}`}
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim()) {
          onAdd(value.trim());
          setValue('');
        }
      }}
    >
      <input
        aria-label={label}
        placeholder={placeholder}
        value={value}
        maxLength={500}
        onChange={(e) => setValue(e.target.value)}
        autoComplete="off"
      />
      {value && (
        <span className="enter-hint" aria-hidden="true">
          ↵
        </span>
      )}
    </form>
  );
}
function TaskSection({
  week,
  tasks,
  onAdd,
  patch,
  toggle,
  open,
  someday = false,
}: {
  week: string;
  tasks: Task[];
  onAdd: (title: string) => void;
  patch: (id: string, p: TaskPatch) => void;
  toggle: (t: Task) => void;
  open: (id: string) => void;
  someday?: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `section:${week}` });
  const rows = flatten(tasks);
  const inputRef = useRef<HTMLDivElement>(null);
  return (
    <section
      ref={setNodeRef}
      className={`task-section ${someday ? 'someday' : 'this-week'} ${isOver ? 'drop-target' : ''}`}
      aria-label={someday ? 'Some day' : 'Weekly tasks'}
    >
      {someday && <h2>Some day</h2>}
      <SortableContext
        items={rows.map((r) => r.task.id)}
        strategy={verticalListSortingStrategy}
      >
        {rows.map(({ task, depth }) => (
          <TaskRow
            key={task.id}
            {...{ task, depth, all: tasks, patch, toggle, open }}
          />
        ))}
      </SortableContext>
      <div ref={inputRef}>
        <TaskInput
          onAdd={onAdd}
          label={someday ? 'New some day task' : 'New weekly task'}
          placeholder={someday ? 'Something for later…' : 'Write a task…'}
        />
      </div>
      {!someday &&
        Array.from({ length: Math.max(0, 7 - rows.length) }, (_, i) => (
          <button
            type="button"
            aria-label="Write a task on this line"
            key={i}
            className="blank-line"
            onClick={() => inputRef.current?.querySelector('input')?.focus()}
          />
        ))}
      {someday && rows.length === 0 && (
        <button
          type="button"
          aria-label="Write a task for later"
          className="blank-line"
          onClick={() => inputRef.current?.querySelector('input')?.focus()}
        />
      )}
    </section>
  );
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
    [confirmDelete, setConfirmDelete] = useState(false);
  const current = tasks.find((t) => t.id === selected),
    dragged = tasks.find((t) => t.id === active);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 7 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 7 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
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
  function dragEnd({ active: a, over }: DragEndEvent) {
    setActive(null);
    if (!over || a.id === over.id) return;
    const source = tasks.find((t) => t.id === a.id);
    if (!source) return;
    if (String(over.id).startsWith('section:')) {
      move(source, String(over.id).slice(8));
      return;
    }
    const target = tasks.find((t) => t.id === over.id);
    if (
      !target ||
      descendants(tasks, source.id).some((t) => t.id === target.id)
    )
      return;
    const siblings = children(
        tasks.filter((t) => t.week === target.week && t.id !== source.id),
        target.parentId,
      ),
      i = siblings.findIndex((t) => t.id === target.id);
    const translated = a.rect.current.translated,
      targetRect = over.rect;
    const after = translated
      ? translated.top + translated.height / 2 >
        targetRect.top + targetRect.height / 2
      : true;
    const position = after
      ? nextPosition(siblings, target.parentId, target.id)
      : ((siblings[i - 1]?.position ?? target.position - 2048) +
          target.position) /
        2;
    move(source, target.week, target.parentId, position);
  }
  function assignDate(value: string) {
    if (!current) return;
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
    <main className="planner-shell">
      <header className="week-header">
        <div className="week-heading">
          <h1>
            Week {weekNumber(week)}
            <span
              className={`current-week-dot ${week === monday() ? 'visible' : ''}`}
              title="Current week"
              aria-hidden="true"
            />
          </h1>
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
            className={`today-button ${week === monday() ? 'is-current' : ''}`}
            onClick={() => navigate(monday())}
          >
            This week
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
        collisionDetection={closestCenter}
        onDragStart={(e) => setActive(String(e.active.id))}
        onDragEnd={dragEnd}
        onDragCancel={() => setActive(null)}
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
              {...{ patch, toggle, open }}
            />
            <TaskSection
              week="someday"
              someday
              tasks={tasks.filter((t) => t.week === 'someday')}
              onAdd={(title) => create(null, undefined, title, 'someday')}
              {...{ patch, toggle, open }}
            />
          </>
        )}
        <DragOverlay>
          {dragged && (
            <div className="drag-preview">
              {dragged.assignedDate && (
                <span>{completionLabel(dragged.assignedDate)}</span>
              )}
              {dragged.title}
              <span className="check-circle">
                <Check size={14} />
              </span>
            </div>
          )}
        </DragOverlay>
      </DndContext>
      <footer className="planner-footer">
        <span>Type, then press Enter.</span>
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
                <Popover>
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
                  <PopoverContent className="date-picker">
                    <label htmlFor="assigned-date">Schedule task</label>
                    <input
                      id="assigned-date"
                      aria-label="Assigned date"
                      type="date"
                      value={current.assignedDate ?? ''}
                      onChange={(e) => assignDate(e.target.value)}
                    />
                    {current.assignedDate && (
                      <button onClick={() => assignDate('')}>
                        Remove date
                      </button>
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
                  <AutoText
                    key={current.id + '-title'}
                    value={current.title}
                    onCommit={(title) => patch(current.id, { title })}
                    className="drawer-title"
                    placeholder="Untitled task"
                    aria-label="Edit task title"
                    maxLength={500}
                  />
                  <Complete task={current} toggle={() => toggle(current)} />
                </div>
                <AutoText
                  key={current.id + '-notes'}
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
                      <ArrowDownLeft size={13} className="subtask-branch" />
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
                      <Complete task={child} toggle={() => toggle(child)} />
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
                  <div className="color-picker">
                    {colors.map((color) => (
                      <button
                        key={color}
                        className={`color-swatch swatch-${color} ${current.color === color ? 'selected' : ''}`}
                        onClick={() => patch(current.id, { color })}
                        aria-label={`${color === 'none' ? 'No' : color} highlight`}
                        aria-pressed={current.color === color}
                      />
                    ))}
                  </div>
                </div>
                <span>
                  {saving ? 'Saving…' : error ? 'Not saved' : 'Saved'}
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
