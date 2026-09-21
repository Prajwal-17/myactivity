'use client';

import { TaskEditor } from '@/components/task-editor';
import { Complete } from '@/components/task-list';
import { offlineFetch } from '@/lib/offline';
import { type Task, type TaskPatch } from '@/lib/tasks';
import { Archive, Plus, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

type Props = {
  week: string;
  tasks: Task[];
  create: (title: string) => void;
  paste: (text: string) => boolean;
  patch: (id: string, value: TaskPatch) => void;
  open: (id: string) => void;
  toggle: (task: Task) => void;
};

function TaskLine({
  task,
  later,
  week,
  patch,
  open,
  toggle,
}: {
  task: Task;
  later?: boolean;
} & Pick<Props, 'week' | 'patch' | 'open' | 'toggle'>) {
  const change = () => {
    if (later) {
      patch(task.id, {
        attention: 'next',
        ...(task.week !== week ? { week, assignedDate: null } : {}),
      });
    } else {
      patch(task.id, { attention: 'parked' });
    }
  };
  return (
    <div className={`week-task${task.completedAt ? ' is-done' : ''}`}>
      <button className="week-task-body" onClick={() => open(task.id)}>
        {task.title || 'Untitled task'}
      </button>
      {!task.completedAt && (
        <button
          className="week-task-action"
          onClick={change}
          aria-label={`${later ? 'Return' : 'Put aside'} ${task.title}`}
          title={later ? 'Return to this week' : 'Put aside'}
        >
          {later ? <RotateCcw size={16} /> : <Archive size={16} />}
        </button>
      )}
      <Complete task={task} toggle={() => toggle(task)} />
    </div>
  );
}

export function AttentionBoard({
  week,
  tasks,
  create,
  paste,
  patch,
  open,
  toggle,
}: Props) {
  const [focus, setFocus] = useState('');
  const [focusLoaded, setFocusLoaded] = useState(false);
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
  const active = roots.filter(
    (task) =>
      task.week === week && !task.completedAt && task.attention !== 'parked',
  );
  const later = roots.filter(
    (task) =>
      !task.completedAt &&
      (task.week === 'someday' ||
        task.week < week ||
        (task.week === week && task.attention === 'parked')),
  );
  const done = roots.filter((task) => task.week === week && task.completedAt);
  const lineProps = { week, patch, open, toggle };
  return (
    <div className="attention-board">
      {focusLoaded && (
        <TaskEditor
          key={week}
          className="attention-focus-input"
          value={focus}
          onCommit={saveFocus}
          maxLength={240}
          placeholder="Focus for this week (optional)"
          aria-label="Focus for this week"
        />
      )}
      <section className="week-list" aria-label="This week">
        <h2>This week</h2>
        {active.map((task) => (
          <TaskLine key={task.id} task={task} {...lineProps} />
        ))}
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
            placeholder="Add a task"
            aria-label="Add a task to this week"
          />
        </div>
      </section>
      {later.length > 0 && (
        <details className="week-closed-list">
          <summary>
            Later <span>{later.length}</span>
          </summary>
          {later.map((task) => (
            <TaskLine key={task.id} task={task} later {...lineProps} />
          ))}
        </details>
      )}
      {done.length > 0 && (
        <details className="week-closed-list">
          <summary>
            Done <span>{done.length}</span>
          </summary>
          {done.map((task) => (
            <TaskLine key={task.id} task={task} {...lineProps} />
          ))}
        </details>
      )}
    </div>
  );
}
