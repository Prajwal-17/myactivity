'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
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
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CornerDownRight,
  GripVertical,
  HelpCircle,
  ListTree,
  LoaderCircle,
  PanelRight,
  Plus,
  StickyNote,
  Trash2,
  X,
  IndentIncrease,
  IndentDecrease,
} from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from '@/components/ui/alert-dialog';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from '@/components/ui/popover';
import { usePlanner } from '@/hooks/use-planner';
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

function weekTitle(week: string) {
  const start = parseDate(week),
    end = parseDate(week);
  end.setDate(end.getDate() + 6);
  return `${start.toLocaleDateString('en-US', { month: 'long' })} ${start.getDate()}–${start.getMonth() === end.getMonth() ? '' : end.toLocaleDateString('en-US', { month: 'short' }) + ' '}${end.getDate()}`;
}
function AutoText({
  value,
  onCommit,
  onKeys,
  ...props
}: Omit<
  React.TextareaHTMLAttributes<HTMLTextAreaElement>,
  'onChange' | 'onKeyDown'
> & {
  value: string;
  onCommit: (value: string) => void;
  onKeys?: (event: React.KeyboardEvent<HTMLTextAreaElement>) => void;
}) {
  const [draft, setDraft] = useState(value);
  const ref = useRef<HTMLTextAreaElement>(null);
  const commit = useRef(onCommit);
  const [source, setSource] = useState(value);
  if (source !== value) {
    setSource(value);
    setDraft(value);
  }
  useEffect(() => {
    commit.current = onCommit;
  }, [onCommit]);
  useEffect(() => {
    if (draft === value) return;
    const timer = setTimeout(() => commit.current(draft), 400);
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('beforeunload', warn);
    };
  }, [draft, value]);
  useEffect(() => {
    if (ref.current) {
      ref.current.style.height = '0px';
      ref.current.style.height = ref.current.scrollHeight + 'px';
    }
  }, [draft]);
  return (
    <textarea
      {...props}
      ref={ref}
      value={draft}
      rows={1}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (draft !== value) onCommit(draft);
      }}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') {
          if (draft !== value) onCommit(draft);
        }
        onKeys?.(e);
      }}
    />
  );
}
function CompleteButton({ task, toggle }: { task: Task; toggle: () => void }) {
  return (
    <button
      className={`complete-button ${task.completedAt ? 'is-complete' : ''}`}
      title={task.completedAt ? 'Reopen task' : 'Mark complete'}
      aria-label={
        task.completedAt
          ? `Reopen ${task.title || 'task'}, completed ${task.completedDate}`
          : `Complete ${task.title || 'task'}`
      }
      onClick={toggle}
    >
      {task.completedDate ? (
        <span>{completionLabel(task.completedDate)}</span>
      ) : (
        <span className="empty-checkbox" />
      )}
    </button>
  );
}

type BlockProps = {
  task: Task;
  depth: number;
  all: Task[];
  patch: (id: string, p: TaskPatch) => void;
  toggle: (t: Task) => void;
  open: (id: string) => void;
  onKeys: (event: React.KeyboardEvent<HTMLTextAreaElement>, task: Task) => void;
};
function Block({ task, depth, all, patch, toggle, open, onKeys }: BlockProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });
  const nested = children(all, task.id);
  const done = nested.filter((t) => t.completedAt).length;
  return (
    <div
      ref={setNodeRef}
      style={
        {
          transform: CSS.Transform.toString(transform),
          transition,
          opacity: isDragging ? 0.35 : 1,
          '--depth': Math.min(depth, 12),
        } as React.CSSProperties
      }
      className={`task-block ${task.completedAt ? 'finished' : ''}`}
      data-task-id={task.id}
    >
      <div
        className="block-content"
        onDoubleClick={(e) => {
          if (e.target === e.currentTarget) open(task.id);
        }}
      >
        <button
          className="drag-handle"
          aria-label={`Move ${task.title || 'task'}`}
          {...attributes}
          {...listeners}
        >
          <GripVertical size={16} />
        </button>
        <div className="tree-control">
          {nested.length > 0 ? (
            <button
              aria-label={
                task.collapsed ? 'Expand subtasks' : 'Collapse subtasks'
              }
              onClick={() =>
                patch(task.id, { collapsed: task.collapsed ? 0 : 1 })
              }
            >
              <ChevronRight
                size={15}
                className={task.collapsed ? '' : 'expanded'}
              />
            </button>
          ) : depth > 0 ? (
            <span className="branch-line" />
          ) : null}
        </div>
        <CompleteButton task={task} toggle={() => toggle(task)} />
        <div className={`task-title-wrap color-${task.color}`}>
          <AutoText
            value={task.title}
            aria-label="Task title"
            placeholder="What’s on your mind?"
            className="task-title"
            maxLength={500}
            data-editor-id={task.id}
            onCommit={(title) => patch(task.id, { title })}
            onKeys={(e) => onKeys(e, task)}
          />
        </div>
        <div className="task-meta">
          {task.notes && <StickyNote size={14} aria-label="Has notes" />}
          {nested.length > 0 && (
            <span className="subtask-count">
              {done}/{nested.length}
            </span>
          )}
        </div>
        <button
          className="open-task"
          aria-label={`Open details for ${task.title || 'task'}`}
          title="Open details"
          onClick={() => open(task.id)}
        >
          <PanelRight size={16} />
        </button>
      </div>
    </div>
  );
}
export default function Page() {
  const [week, setWeek] = useState(() => monday()),
    [selected, setSelected] = useState<string | null>(null),
    [deleting, setDeleting] = useState<string | null>(null),
    [hideCompleted, setHideCompleted] = useState(false),
    [subtaskTitle, setSubtaskTitle] = useState(''),
    [notice, setNotice] = useState('');
  const planner = usePlanner(week);
  const { tasks, create, patch, remove, loading, saving, error } = planner;
  const current = tasks.find((t) => t.id === selected);
  const rows = flatten(tasks).filter(
    ({ task }) => !hideCompleted || !task.completedAt,
  );
  const completed = tasks.filter((t) => t.completedAt).length;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const focusTask = useCallback((id: string) => {
    requestAnimationFrame(() => {
      document
        .querySelector<HTMLTextAreaElement>(`[data-editor-id="${id}"]`)
        ?.focus();
    });
  }, []);
  const add = useCallback(
    (parentId: string | null = null, afterId?: string) => {
      if (parentId) patch(parentId, { collapsed: 0 });
      const id = create(parentId, afterId);
      setHideCompleted(false);
      focusTask(id);
      return id;
    },
    [create, patch, focusTask],
  );
  const toggle = useCallback(
    (task: Task) =>
      patch(task.id, {
        completed: !task.completedAt,
        completedDate: dateKey(new Date()),
      }),
    [patch],
  );
  const navigate = (next: string) => {
    if (planner.hasPending()) {
      setNotice('Let your changes finish saving before switching weeks.');
      return;
    }
    setSelected(null);
    setWeek(next);
    setNotice('');
  };
  const indent = (task: Task) => {
    const siblings = children(tasks, task.parentId),
      index = siblings.findIndex((t) => t.id === task.id),
      previous = siblings[index - 1];
    if (!previous) {
      setNotice('Add a task above this one to nest it underneath.');
      return;
    }
    patch(previous.id, { collapsed: 0 });
    patch(task.id, {
      parentId: previous.id,
      position: nextPosition(tasks, previous.id),
    });
    focusTask(task.id);
  };
  const outdent = (task: Task) => {
    const parent = tasks.find((t) => t.id === task.parentId);
    if (!parent) return;
    patch(task.id, {
      parentId: parent.parentId,
      position: nextPosition(tasks, parent.parentId, parent.id),
    });
    focusTask(task.id);
  };
  const onKeys = (e: React.KeyboardEvent<HTMLTextAreaElement>, task: Task) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      toggle(task);
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      add(task.parentId, task.id);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) outdent(task);
      else indent(task);
    } else if (e.key === 'Backspace' && e.currentTarget.value === '') {
      e.preventDefault();
      if (children(tasks, task.id).length) setDeleting(task.id);
      else {
        const i = rows.findIndex((row) => row.task.id === task.id);
        remove(task.id);
        if (rows[i - 1]) focusTask(rows[i - 1].task.id);
      }
    } else if (e.key === 'Escape') {
      e.currentTarget.blur();
    } else if ((e.metaKey || e.ctrlKey) && e.key === '.') {
      e.preventDefault();
      setSelected(task.id);
    }
  };
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const task = tasks.find((t) => t.id === active.id),
      target = tasks.find((t) => t.id === over.id);
    if (
      !task ||
      !target ||
      descendants(tasks, task.id).some((t) => t.id === target.id)
    )
      return;
    const siblings = children(tasks, target.parentId).filter(
      (t) => t.id !== task.id,
    );
    const i = siblings.findIndex((t) => t.id === target.id);
    const movingDown =
      rows.findIndex((r) => r.task.id === task.id) <
      rows.findIndex((r) => r.task.id === target.id);
    const position = movingDown
      ? target.position +
        ((siblings[i + 1]?.position ?? target.position + 2048) -
          target.position) /
          2
      : ((siblings[i - 1]?.position ?? target.position - 2048) +
          target.position) /
        2;
    patch(task.id, { parentId: target.parentId, position });
  };
  const addSubtask = () => {
    if (!current || !subtaskTitle.trim()) return;
    patch(current.id, { collapsed: 0 });
    create(current.id, undefined, subtaskTitle.trim());
    setSubtaskTitle('');
  };
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 4500);
    return () => clearTimeout(timer);
  }, [notice]);
  const actionsRef = useRef({ tasks, create, toggle, navigate });
  useEffect(() => {
    actionsRef.current = { tasks, create, toggle, navigate };
  });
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
    const controller = new AbortController();
    const register = (tool: unknown) => {
      try {
        void Promise.resolve(
          context.registerTool(tool, { signal: controller.signal }),
        ).catch(() => {});
      } catch {}
    };
    register({
      name: 'list_week_tasks',
      description: 'Read the tasks in the currently displayed week.',
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true, untrustedContentHint: true },
      execute: () => ({
        week,
        tasks: actionsRef.current.tasks.map(
          ({ id, title, parentId, completedDate }) => ({
            id,
            title,
            parentId,
            completedDate,
          }),
        ),
      }),
    });
    return () => controller.abort();
  }, [week]);
  return (
    <MotionConfig reducedMotion="user">
      <main className="planner-shell">
        <header className="app-header">
          <Link href="/" className="wordmark">
            weeknote<span>.</span>
          </Link>
          <div className="header-right">
            <output className={`sync-status ${error ? 'sync-error' : ''}`}>
              {saving ? (
                <LoaderCircle size={14} className="spin" />
              ) : (
                <Cloud size={14} />
              )}
              <span>
                {error
                  ? 'Changes need attention'
                  : saving
                    ? 'Saving…'
                    : loading
                      ? 'Loading…'
                      : 'All changes saved'}
              </span>
            </output>
            <span className="avatar" title="Your personal space">
              P
            </span>
          </div>
        </header>
        <section className="week-header">
          <div>
            <p className="eyebrow">Your week, at your pace</p>
            <Popover>
              <PopoverTrigger className="week-title-button">
                <h1>
                  {weekTitle(week)}
                  <span>{parseDate(week).getFullYear()}</span>
                </h1>
                <ChevronDown size={18} />
              </PopoverTrigger>
              <PopoverContent className="week-picker">
                <label htmlFor="jump-week">Jump to a week</label>
                <input
                  id="jump-week"
                  type="date"
                  value={week}
                  onChange={(e) => {
                    if (e.target.value)
                      navigate(monday(parseDate(e.target.value)));
                  }}
                />
                <p>Select any date to open its week.</p>
              </PopoverContent>
            </Popover>
          </div>
          <nav className="week-navigation" aria-label="Week navigation">
            <button
              aria-label="Previous week"
              disabled={saving}
              onClick={() => navigate(shiftWeek(week, -1))}
            >
              <ChevronLeft size={17} />
            </button>
            <button
              onClick={() => navigate(monday())}
              disabled={saving || week === monday()}
            >
              This week
            </button>
            <button
              aria-label="Next week"
              disabled={saving}
              onClick={() => navigate(shiftWeek(week, 1))}
            >
              <ChevronRight size={17} />
            </button>
          </nav>
        </section>
        {error && (
          <div className="error-banner" role="alert">
            <span>{error} Your edits stay here until they save.</span>
            <button onClick={planner.retry}>Retry</button>
          </div>
        )}
        <section className="paper" aria-label="Weekly task planner">
          <div className="paper-toolbar">
            <span>
              <ListTree size={16} />
              {week === monday() ? 'This week' : 'Weekly tasks'}
            </span>
            <div className="progress-area">
              <span>
                {completed} of {tasks.length} complete
              </span>
              <div className="progress-track" aria-hidden="true">
                <motion.div
                  animate={{
                    width: `${tasks.length ? (completed / tasks.length) * 100 : 0}%`,
                  }}
                  transition={{ duration: 0.3 }}
                />
              </div>
            </div>
          </div>
          {loading ? (
            <div className="loading-state" aria-label="Loading your tasks">
              <div />
              <div />
              <div />
            </div>
          ) : (
            <>
              {!tasks.length ? (
                <div className="empty-state">
                  <div className="empty-icon">
                    <CornerDownRight size={24} />
                  </div>
                  <h2>A little space for what’s next.</h2>
                  <p>Add a task. Break it down. Make it your week.</p>
                  <button
                    className="add-task"
                    disabled={!!error}
                    onClick={() => add()}
                  >
                    <Plus size={17} /> Add your first task
                  </button>
                  <div className="empty-rules" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </div>
                </div>
              ) : (
                <div className="task-list">
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={onDragEnd}
                  >
                    <SortableContext
                      items={rows.map((r) => r.task.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      {rows.map(({ task, depth }) => (
                        <Block
                          key={task.id}
                          task={task}
                          depth={depth}
                          all={tasks}
                          patch={patch}
                          toggle={toggle}
                          open={setSelected}
                          onKeys={onKeys}
                        />
                      ))}
                    </SortableContext>
                  </DndContext>
                  {rows.length === 0 && (
                    <p className="all-done">
                      A clear list. A little room to breathe.
                    </p>
                  )}
                  <button className="add-block" onClick={() => add()}>
                    <Plus size={16} /> Add a task<span>↵</span>
                  </button>
                </div>
              )}
            </>
          )}
          <div className="paper-bottom">
            <label htmlFor="hide-completed">
              <Checkbox
                id="hide-completed"
                checked={hideCompleted}
                onCheckedChange={(value) => setHideCompleted(!!value)}
              />{' '}
              Hide completed
            </label>
            <span>
              {tasks.length
                ? `${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}, one week`
                : 'One week. A fresh page.'}
            </span>
          </div>
        </section>
        <footer className="planner-footer">
          <span>
            <kbd>Enter</kbd> new block <span>·</span>
            <kbd>Tab</kbd> nest <span>·</span>
            <kbd>Shift Tab</kbd> unnest
          </span>
          <Popover>
            <PopoverTrigger className="help-button">
              <HelpCircle size={15} /> A few shortcuts
            </PopoverTrigger>
            <PopoverContent className="shortcuts">
              <strong>Make yourself at home</strong>
              <p>
                <span>New task below</span>
                <kbd>Enter</kbd>
              </p>
              <p>
                <span>Nest under previous task</span>
                <kbd>Tab</kbd>
              </p>
              <p>
                <span>Move one level up</span>
                <kbd>Shift Tab</kbd>
              </p>
              <p>
                <span>Complete / reopen</span>
                <kbd>⌘ / Ctrl Enter</kbd>
              </p>
              <p>
                <span>Open task details</span>
                <kbd>⌘ / Ctrl .</kbd>
              </p>
              <p className="shortcut-note">
                Drag the handle to reorder a task and its subtasks.
              </p>
            </PopoverContent>
          </Popover>
        </footer>
        <AnimatePresence>
          {notice && (
            <motion.output
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="toast"
            >
              {notice}
              <button aria-label="Dismiss" onClick={() => setNotice('')}>
                <X size={14} />
              </button>
            </motion.output>
          )}
        </AnimatePresence>
        <Sheet
          open={!!current}
          onOpenChange={(open) => {
            if (!open) {
              setSelected(null);
              setSubtaskTitle('');
            }
          }}
        >
          <SheetContent
            className={`task-drawer drawer-${current?.color ?? 'none'}`}
            showCloseButton={false}
          >
            {current && (
              <>
                <div className="drawer-top">
                  <span>
                    <PanelRight size={15} /> Task details
                  </span>
                  <button
                    aria-label="Close task details"
                    onClick={() => setSelected(null)}
                  >
                    <X size={20} />
                  </button>
                </div>
                <SheetTitle className="sr-only">Task details</SheetTitle>
                <SheetDescription className="sr-only">
                  Edit the task, notes, color, week, and subtasks.
                </SheetDescription>
                <div className="drawer-scroll">
                  <div className="drawer-week">
                    <CalendarDays size={15} />
                    <label htmlFor="task-week">Week of</label>
                    <input
                      id="task-week"
                      type="date"
                      value={current.week}
                      disabled={saving}
                      onChange={(e) => {
                        if (e.target.value) {
                          const next = monday(parseDate(e.target.value));
                          if (next !== current.week) {
                            patch(current.id, { week: next, parentId: null });
                            setSelected(null);
                            setNotice(
                              `Moved to the week of ${parseDate(next).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, including subtasks.`,
                            );
                          }
                        }
                      }}
                    />
                  </div>
                  <AutoText
                    value={current.title}
                    className="drawer-title"
                    placeholder="Untitled task"
                    aria-label="Edit task title"
                    maxLength={500}
                    onCommit={(title) => patch(current.id, { title })}
                  />
                  <button
                    className={`drawer-completion ${current.completedAt ? 'done' : ''}`}
                    onClick={() => toggle(current)}
                  >
                    {current.completedDate ? (
                      <>
                        <span className="date-chip">
                          {completionLabel(current.completedDate)}
                        </span>
                        <span>Completed · click to reopen</span>
                      </>
                    ) : (
                      <>
                        <span className="empty-checkbox" />
                        <span>Mark complete</span>
                      </>
                    )}
                  </button>
                  <div
                    className="color-picker"
                    aria-label="Task highlight color"
                  >
                    <span>Highlight</span>
                    <div>
                      {colors.map((color) => (
                        <button
                          key={color}
                          className={`color-swatch swatch-${color} ${color === current.color ? 'selected' : ''}`}
                          aria-label={`${color === 'none' ? 'No' : color} highlight`}
                          aria-pressed={color === current.color}
                          onClick={() => patch(current.id, { color })}
                        >
                          {color === 'none' && <span />}
                        </button>
                      ))}
                    </div>
                  </div>
                  <section className="notes-section">
                    <h3>
                      <StickyNote size={15} /> Notes
                    </h3>
                    <AutoText
                      value={current.notes}
                      className="notes-input"
                      placeholder="A thought, a link, a little more context…"
                      aria-label="Task notes"
                      maxLength={20000}
                      onCommit={(notes) => patch(current.id, { notes })}
                    />
                  </section>
                  <section className="subtasks-section">
                    <h3>
                      <ListTree size={16} /> Subtasks
                      <span>{children(tasks, current.id).length}</span>
                    </h3>
                    {children(tasks, current.id).map((child) => (
                      <div className="drawer-subtask" key={child.id}>
                        <CompleteButton
                          task={child}
                          toggle={() => toggle(child)}
                        />
                        <button
                          className={child.completedAt ? 'struck' : ''}
                          onClick={() => setSelected(child.id)}
                        >
                          {child.title || 'Untitled task'}
                        </button>
                        <button
                          aria-label={`Open ${child.title || 'subtask'}`}
                          onClick={() => setSelected(child.id)}
                        >
                          <ChevronRight size={14} />
                        </button>
                      </div>
                    ))}
                    <form
                      className="subtask-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        addSubtask();
                      }}
                    >
                      <Plus size={16} />
                      <input
                        aria-label="New subtask"
                        placeholder="Add a subtask…"
                        value={subtaskTitle}
                        maxLength={500}
                        onChange={(e) => setSubtaskTitle(e.target.value)}
                      />
                      <button
                        type="submit"
                        disabled={!subtaskTitle.trim()}
                        aria-label="Create subtask"
                      >
                        ↵
                      </button>
                    </form>
                  </section>
                  <div className="block-actions">
                    <button onClick={() => indent(current)}>
                      <IndentIncrease size={16} /> Nest task
                    </button>
                    {current.parentId && (
                      <button onClick={() => outdent(current)}>
                        <IndentDecrease size={16} /> Unnest task
                      </button>
                    )}
                  </div>
                </div>
                <div className="drawer-footer">
                  <button
                    className="delete-task"
                    onClick={() => setDeleting(current.id)}
                  >
                    <Trash2 size={15} /> Delete task
                  </button>
                  <span>
                    {saving
                      ? 'Saving…'
                      : error
                        ? 'Not saved'
                        : 'Saved automatically'}
                  </span>
                </div>
              </>
            )}
          </SheetContent>
        </Sheet>
        <AlertDialog
          open={!!deleting}
          onOpenChange={(open) => {
            if (!open) setDeleting(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogTitle>Delete this task?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting && descendants(tasks, deleting).length > 1
                ? 'This will also delete its nested subtasks. '
                : ' '}
              This can’t be undone.
            </AlertDialogDescription>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep task</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-white"
                onClick={() => {
                  if (deleting) {
                    remove(deleting);
                    if (selected === deleting) setSelected(null);
                    setDeleting(null);
                  }
                }}
              >
                Delete task
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </main>
    </MotionConfig>
  );
}
