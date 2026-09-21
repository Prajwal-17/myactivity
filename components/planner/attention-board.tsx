'use client';
import { TaskEditor } from '@/components/task-editor';
import { attentionBucket, currentRows, isWorkDay } from '@/lib/attention';
import {
  calendarDate,
  children,
  dateKey,
  parseDate,
  type Task,
  type TaskPatch,
} from '@/lib/tasks';
import { Check, Plus, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { SnoozeMenu } from './snooze-menu';

type Props = {
  tasks: Task[];
  create: (title: string) => void;
  paste: (text: string) => boolean;
  patch: (id: string, value: TaskPatch) => void;
  open: (id: string) => void;
  toggle: (task: Task) => void;
};

export function AttentionBoard({
  tasks,
  create,
  paste,
  patch,
  open,
  toggle,
}: Props) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = setInterval(refresh, 1000);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  const roots = tasks.filter((task) => !task.parentId);
  const active = currentRows(tasks, now);
  const later = roots.filter((task) => attentionBucket(task, now) === 'later');
  const settled = roots.filter(
    (task) => attentionBucket(task, now) === 'settled',
  );
  const line = (task: Task, hidden = false) => {
    const subtasks = children(tasks, task.id);
    const next =
      subtasks.find((child) => !child.completedAt && isWorkDay(child, now)) ??
      subtasks.find((child) => !child.completedAt);
    const parent = tasks.find((parent) => parent.id === task.parentId);
    const restore = () =>
      patch(task.id, {
        attention: 'next',
        snoozedUntil: null,
        ...(task.completedAt ? { completed: false } : {}),
      });
    return (
      <div
        key={task.id}
        className={`week-task${task.completedAt ? ' is-done' : ''}`}
      >
        <button className="week-task-body" onClick={() => open(task.id)}>
          {parent && <span className="task-context">{parent.title}</span>}
          <span className="current-title">{task.title || 'Untitled task'}</span>
          {task.assignedDate && (
            <span className="task-context">
              {task.assignedDate === dateKey(now)
                ? 'Today'
                : calendarDate(parseDate(task.assignedDate), true)}
            </span>
          )}
          {!hidden && next && (
            <span className="task-context">
              Next: {next.title}
              {next.assignedDate
                ? ` · ${calendarDate(parseDate(next.assignedDate))}`
                : ''}
            </span>
          )}
          {hidden && task.snoozedUntil && !task.completedAt && (
            <span className="task-context">
              Returns{' '}
              {new Date(task.snoozedUntil).toLocaleString([], {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })}
            </span>
          )}
        </button>
        {hidden ? (
          <button
            className="week-task-action"
            onClick={restore}
            aria-label={`Return ${task.title}`}
            title="Return to Current"
          >
            <RotateCcw size={16} />
          </button>
        ) : (
          <>
            {!task.parentId && (
              <SnoozeMenu
                title={task.title}
                onSnooze={(until) => {
                  patch(task.id, { snoozedUntil: until, attention: 'next' });
                }}
                onLater={() => {
                  patch(task.id, { attention: 'parked', snoozedUntil: null });
                  if (isWorkDay(task, now))
                    toast(
                      'This task stays visible because its work day has arrived. Clear its work day to put it aside.',
                    );
                }}
              />
            )}
            <button
              className="week-task-action settle-action"
              onClick={() => toggle(task)}
              aria-label={`Settle ${task.title}`}
              title="Settle"
            >
              <Check size={17} />
            </button>
          </>
        )}
      </div>
    );
  };
  return (
    <div className="attention-board">
      <section className="week-list" aria-label="Current tasks">
        {!active.length && (
          <p className="current-empty">
            A little room to think. Add what you want to work on.
          </p>
        )}
        {active.map((task) => line(task))}
        <div className="week-add">
          <Plus size={17} aria-hidden="true" />
          <TaskEditor
            value=""
            onCommit={(title) => {
              if (title.trim()) create(title.trim());
            }}
            onPasteTasks={paste}
            clearAfterSave
            maxLength={500}
            placeholder="Add something to work on…"
            aria-label="Add a task"
          />
        </div>
      </section>
      {later.length > 0 && (
        <details className="week-closed-list">
          <summary>
            Later <span>{later.length}</span>
          </summary>
          {later.map((task) => line(task, true))}
        </details>
      )}
      {settled.length > 0 && (
        <details className="week-closed-list">
          <summary>
            Settled <span>{settled.length}</span>
          </summary>
          {settled.map((task) => line(task, true))}
        </details>
      )}
    </div>
  );
}
