'use client';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form } from '@/components/ui/form';
import { useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  MoreHorizontal,
  Plus,
  Repeat2,
} from 'lucide-react';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  newTask,
  type Snapshot,
  type Task,
  type TaskPatch,
} from '@/lib/core/types';
import { dateLabel } from '@/lib/core/dates';
import { closeTask, openTask } from '@/lib/ui-store';
import { DescriptionEditor } from './editor';
import { Images } from './images';
import { ActionMenu, type MenuAction } from './primitives';
import { TaskRow } from './task-row';
import type { Dispatch } from './organization';
export function Detail({
  task,
  snapshot,
  current,
  dispatch,
  actions,
  onSchedule,
  onRepeat,
  onMove,
  onPatch,
}: {
  task: Task;
  snapshot: Snapshot;
  current: string;
  dispatch: Dispatch;
  actions: (t: Task) => MenuAction[];
  onSchedule: () => void;
  onRepeat: () => void;
  onMove: () => void;
  onPatch: (patch: TaskPatch) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null),
    [subtask, setSubtask] = useState(''),
    [saveState, setSaveState] = useState('');
  const title = draft ?? task.title;
  const children = snapshot.tasks
      .filter((t) => t.parentId === task.id && !t.deletedAt)
      .sort((a, b) => a.position - b.position),
    parent = snapshot.tasks.find((t) => t.id === task.parentId);
  const saveTitle = () => {
    if (title.trim() && title !== task.title) onPatch({ title: title.trim() });
    setDraft(null);
  };
  return (
    <Card
      className="detail-pane gap-0 rounded-none py-0 ring-0"
      as="aside"
      aria-label="Task details"
    >
      <header className="detail-header">
        <Button
          variant="ghost"
          className="icon-button detail-back"
          aria-label="Close task"
          onClick={closeTask}
        >
          <ArrowLeft size={19} />
        </Button>
        <Checkbox
          checked={task.status !== 'open'}
          className={`task-check ${task.status !== 'open' ? 'checked' : ''}`}
          aria-label={task.status === 'open' ? 'Complete task' : 'Reopen task'}
          onCheckedChange={() =>
            void dispatch(
              {
                type: 'task.status',
                ids: [task.id],
                status: task.status === 'open' ? 'completed' : 'open',
              },
              task.status === 'open' ? 'Task completed' : 'Task reopened',
            )
          }
        />
        <Button
          variant="ghost"
          className={`detail-date ${task.plannedDate && task.plannedDate < current ? 'overdue' : ''}`}
          onClick={onSchedule}
        >
          <CalendarDays size={16} />
          {task.plannedDate ? dateLabel(task.plannedDate, current) : 'Set date'}
          {task.plannedTime && ` · ${task.plannedTime}`}
        </Button>
        <ActionMenu label="Task actions" actions={actions(task)}>
          <MoreHorizontal size={19} />
        </ActionMenu>
      </header>
      <CardContent className="detail-scroll">
        {parent && (
          <Button
            variant="ghost"
            className="detail-parent"
            onClick={() => openTask(parent.id)}
          >
            ↳ {parent.title}
          </Button>
        )}
        <Textarea
          className="detail-title"
          aria-label="Task title"
          value={title}
          rows={Math.min(6, Math.max(1, Math.ceil(title.length / 32)))}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={saveTitle}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              saveTitle();
              e.currentTarget.blur();
            }
          }}
        />
        <DescriptionEditor
          key={task.id}
          value={task.description}
          onChange={async (description) => {
            setSaveState('Saving…');
            try {
              await dispatch({
                type: 'task.patch',
                ids: [task.id],
                patch: { description },
                scope: 'one',
              });
              setSaveState('');
            } catch {
              setSaveState('Could not save. Retry.');
            }
          }}
        />
        {!task.parentId && (
          <section className="subtasks">
            <div className="subtask-heading">
              <span>Subtasks</span>
              {children.length > 0 && (
                <small>
                  {children.filter((t) => t.status !== 'open').length} /{' '}
                  {children.length}
                </small>
              )}
            </div>
            <SortableContext
              items={children.map((t) => `detail-task:${t.id}`)}
              strategy={verticalListSortingStrategy}
            >
              {children.map((t) => (
                <TaskRow
                  key={t.id}
                  task={t}
                  snapshot={snapshot}
                  current={current}
                  dispatch={dispatch}
                  actions={actions(t)}
                  prefix="detail-"
                  compact
                />
              ))}
            </SortableContext>
            <Form
              className="add-subtask"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!subtask.trim()) return;
                await dispatch({
                  type: 'task.create',
                  task: newTask(subtask, {
                    parentId: task.id,
                    listId: task.listId,
                    sectionId: task.sectionId,
                    timezone: task.timezone,
                  }),
                });
                setSubtask('');
              }}
            >
              <Plus size={16} />
              <Input
                aria-label="Add subtask"
                placeholder="Add subtask"
                value={subtask}
                onChange={(e) => setSubtask(e.target.value)}
              />
            </Form>
          </section>
        )}
        <Images taskId={task.id} snapshot={snapshot} dispatch={dispatch} />
        <Button variant="ghost" className="repeat-button" onClick={onRepeat}>
          <Repeat2 size={15} />
          {task.seriesId ? 'Repeating task' : 'Set repeat'}
        </Button>
        <p className="detail-save" aria-live="polite">
          {draft !== null && draft !== task.title
            ? 'Editing title…'
            : saveState}
        </p>
      </CardContent>
      <CardFooter className="detail-footer">
        <Button variant="ghost" onClick={onMove}>
          <span
            className="list-dot"
            style={{
              background: snapshot.lists.find((l) => l.id === task.listId)
                ?.color,
            }}
          />
          {snapshot.lists.find((l) => l.id === task.listId)?.name ?? 'Inbox'}
          <ChevronDown size={13} />
        </Button>
        <Button
          variant="ghost"
          className="icon-button"
          aria-label="Close task details"
          onClick={closeTask}
        >
          <ArrowLeft size={16} />
        </Button>
      </CardFooter>
    </Card>
  );
}
