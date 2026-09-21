'use client';

import { Complete } from '@/components/task-list';
import { TaskEditor } from '@/components/task-editor';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { offlineFetch } from '@/lib/offline';
import {
  calendarDate,
  children,
  monday,
  parseDate,
  shiftWeek,
  type Attention,
  type Task,
  type TaskPatch,
} from '@/lib/tasks';
import { ChevronDown, MoreHorizontal, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

type Props = {
  week: string;
  tasks: Task[];
  create: (title: string) => void;
  patch: (id: string, value: TaskPatch) => void;
  setAttention: (task: Task, attention: Attention) => void;
  open: (id: string) => void;
  toggle: (task: Task) => void;
};

function atNine(date: Date) {
  const value = new Date(date);
  value.setHours(9, 0, 0, 0);
  return value.toISOString();
}

function TaskMenu({
  task,
  patch,
  setAttention,
  now,
}: {
  task: Task;
  patch: Props['patch'];
  setAttention: Props['setAttention'];
  now: number;
}) {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState('');
  const snooze = (until: string) => {
    patch(task.id, { attention: 'parked', snoozedUntil: until });
    setOpen(false);
  };
  const tomorrow = () => {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    snooze(atNine(date));
  };
  const choose = (attention: Attention) => {
    setAttention(task, attention);
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className="week-task-menu-trigger"
        aria-label={`Options for ${task.title}`}
      >
        <MoreHorizontal size={19} />
      </PopoverTrigger>
      <PopoverContent align="end" className="week-task-menu">
        <button onClick={() => choose('now')}>Focus now</button>
        <button onClick={() => choose('next')}>Keep this week</button>
        <button onClick={() => choose('parked')}>Move to Later</button>
        <div className="week-task-menu-divider" />
        <button onClick={tomorrow}>Remind tomorrow</button>
        <button
          onClick={() => snooze(atNine(parseDate(shiftWeek(monday(), 1))))}
        >
          Remind next week
        </button>
        <label htmlFor={`remind-${task.id}`}>Or choose a time</label>
        <div className="week-task-menu-date">
          <input
            id={`remind-${task.id}`}
            type="datetime-local"
            value={custom}
            onChange={(event) => setCustom(event.target.value)}
          />
          <button
            disabled={!custom || new Date(custom).getTime() <= now}
            onClick={() => snooze(new Date(custom).toISOString())}
          >
            Set
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function TaskLine({
  task,
  tasks,
  now,
  patch,
  setAttention,
  open,
  toggle,
}: {
  task: Task;
  tasks: Task[];
  now: number;
} & Pick<Props, 'patch' | 'setAttention' | 'open' | 'toggle'>) {
  const parent = task.parentId
    ? tasks.find((item) => item.id === task.parentId)
    : null;
  const subtasks = children(tasks, task.id);
  const done = subtasks.filter((item) => item.completedAt).length;
  const returned = task.snoozedUntil && Date.parse(task.snoozedUntil) <= now;
  return (
    <div className={`week-task${task.completedAt ? ' is-done' : ''}`}>
      <button className="week-task-body" onClick={() => open(task.id)}>
        <span className="week-task-title">{task.title || 'Untitled task'}</span>
        <span className="week-task-meta">
          {parent && <span>{parent.title}</span>}
          {!task.completedAt && task.attention === 'now' && (
            <span className="week-task-now">Now</span>
          )}
          {!task.completedAt && returned && <span>Back for review</span>}
          {!task.completedAt && task.isCommitment && <span>Committed</span>}
          {task.dueDate && (
            <span>Due {calendarDate(parseDate(task.dueDate))}</span>
          )}
          {task.assignedDate && (
            <span>{calendarDate(parseDate(task.assignedDate))}</span>
          )}
          {subtasks.length > 0 && (
            <span>
              {done}/{subtasks.length} steps
            </span>
          )}
        </span>
      </button>
      {!task.completedAt && (
        <TaskMenu
          task={task}
          patch={patch}
          setAttention={setAttention}
          now={now}
        />
      )}
      <Complete task={task} toggle={() => toggle(task)} />
    </div>
  );
}

export function AttentionBoard({
  week,
  tasks,
  create,
  patch,
  setAttention,
  open,
  toggle,
}: Props) {
  const [focus, setFocus] = useState('');
  const [focusLoaded, setFocusLoaded] = useState(false);
  const [newTask, setNewTask] = useState('');
  const [nowTime, setNowTime] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowTime(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    let live = true;
    void offlineFetch(`/api/focus?week=${week}`)
      .then(async (response) => {
        const result = (await response.json()) as { statement: string };
        if (live) {
          setFocus(result.statement);
          setFocusLoaded(true);
        }
      })
      .catch(() => {
        if (live) setFocusLoaded(true);
      });
    return () => {
      live = false;
    };
  }, [week]);
  const saveFocus = (statement: string) => {
    setFocus(statement);
    void offlineFetch('/api/focus', {
      method: 'PUT',
      body: JSON.stringify({ week, statement }),
    }).catch(() => toast.error('Could not save the weekly focus.'));
  };
  const roots = tasks.filter((task) => !task.parentId);
  const waiting = (task: Task) =>
    Boolean(task.snoozedUntil && Date.parse(task.snoozedUntil) > nowTime);
  const returned = (task: Task) =>
    Boolean(task.snoozedUntil && Date.parse(task.snoozedUntil) <= nowTime);
  const thisWeek = tasks
    .filter(
      (task) =>
        !task.completedAt &&
        (task.isCommitment ||
          Boolean(task.dueDate) ||
          returned(task) ||
          (!task.parentId &&
            (task.attention === 'now' ||
              (task.week === week &&
                task.attention === 'next' &&
                !waiting(task))))),
    )
    .sort(
      (a, b) =>
        Number(b.attention === 'now') - Number(a.attention === 'now') ||
        (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') ||
        a.position - b.position,
    );
  const shown = new Set(thisWeek.map((task) => task.id));
  const later = roots.filter(
    (task) =>
      !task.completedAt &&
      !shown.has(task.id) &&
      (task.week === 'someday' || task.week <= week),
  );
  const done = roots.filter((task) => task.completedAt && task.week === week);
  const lineProps = { tasks, now: nowTime, patch, setAttention, open, toggle };
  return (
    <div className="attention-board">
      <div className="week-focus-line">
        <label htmlFor="weekly-focus">Focus this week</label>
        {focusLoaded && (
          <TaskEditor
            id="weekly-focus"
            key={week}
            className="attention-focus-input"
            value={focus}
            onCommit={saveFocus}
            enterSaves={false}
            maxLength={1000}
            placeholder="What matters most?"
            aria-label="Focus this week"
          />
        )}
      </div>
      <section className="week-list" aria-label="This week">
        <h2>This week</h2>
        {thisWeek.map((task) => (
          <TaskLine key={task.id} task={task} {...lineProps} />
        ))}
        <form
          className="week-add"
          onSubmit={(event) => {
            event.preventDefault();
            if (!newTask.trim()) return;
            create(newTask.trim());
            setNewTask('');
          }}
        >
          <Plus size={17} aria-hidden="true" />
          <input
            value={newTask}
            onChange={(event) => setNewTask(event.target.value)}
            placeholder="Add a task"
            aria-label="Add a task to this week"
          />
        </form>
      </section>
      {later.length > 0 && (
        <details className="week-closed-list">
          <summary>
            Later{' '}
            <span>
              {later.length} <ChevronDown size={15} />
            </span>
          </summary>
          {later.map((task) => (
            <TaskLine key={task.id} task={task} {...lineProps} />
          ))}
        </details>
      )}
      {done.length > 0 && (
        <details className="week-closed-list">
          <summary>
            Done{' '}
            <span>
              {done.length} <ChevronDown size={15} />
            </span>
          </summary>
          {done.map((task) => (
            <TaskLine key={task.id} task={task} {...lineProps} />
          ))}
        </details>
      )}
    </div>
  );
}
