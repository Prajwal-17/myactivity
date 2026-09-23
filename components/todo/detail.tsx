'use client';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form } from '@/components/ui/form';
import { useState } from 'react';
import {
  Briefcase,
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
import { openTask } from '@/lib/ui-store';
import { DescriptionEditor } from './markdown-editor';
import { Images } from './images';
import { ActionMenu, type MenuAction } from './primitives';
import { TaskRow } from './task-row';
import type { Dispatch } from './organization';
import { taskCheckClass } from './styles';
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
      className="min-h-0 min-w-0 max-w-full gap-0 rounded-none border-0 bg-transparent py-0 shadow-none ring-0"
      as="section"
      aria-label="Task details"
    >
      <CardContent className="min-w-0 overflow-x-hidden px-5 pt-2 pb-4 [overflow-wrap:anywhere] max-[767px]:px-0">
        {parent && (
          <Button
            variant="ghost"
            className="mb-2.5 p-0 text-left text-[13px] text-muted-foreground"
            onClick={() => openTask(parent.id)}
          >
            ↳ {parent.title}
          </Button>
        )}
        <div className="mb-2 flex items-start gap-3">
          <Checkbox
            checked={task.status !== 'open'}
            className={`${taskCheckClass} mt-1 ${task.status !== 'open' ? 'border-success bg-success' : ''}`}
            aria-label={
              task.status === 'open' ? 'Complete task' : 'Reopen task'
            }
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
          <Textarea
            className="h-auto min-h-8 resize-none overflow-hidden rounded-none border-0 bg-transparent p-0 text-lg leading-[1.35] font-semibold tracking-[-0.02em] text-foreground shadow-none hover:border-0 focus-visible:border-0 focus-visible:ring-0"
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
        </div>
        <div className="mb-4">
          <Button
            variant="ghost"
            className={`grid min-h-10 w-full grid-cols-[20px_1fr_auto] items-center gap-2 rounded-none border-b border-border px-0 text-left text-xs text-muted-foreground hover:bg-surface ${task.plannedDate && task.plannedDate < current ? 'text-overdue' : ''}`}
            onClick={onSchedule}
          >
            <CalendarDays size={17} />
            <span>Due date</span>
            <strong className="text-xs font-medium text-foreground">
              {task.plannedDate
                ? dateLabel(task.plannedDate, current)
                : 'Set date'}
              {task.plannedTime && ` · ${task.plannedTime}`}
            </strong>
          </Button>
          <Button
            variant="ghost"
            className="grid min-h-10 w-full grid-cols-[20px_1fr_auto_14px] items-center gap-2 rounded-none border-b border-border px-0 text-left text-xs text-muted-foreground hover:bg-surface"
            onClick={onMove}
          >
            <Briefcase size={17} />
            <span>List</span>
            <strong className="text-xs font-medium text-foreground">
              {snapshot.lists.find((l) => l.id === task.listId)?.name ??
                'Inbox'}
            </strong>
            <ChevronDown size={13} />
          </Button>
        </div>
        <section className="border-b border-border pb-4">
          <h2 className="mt-0 mb-2 text-xs font-semibold text-muted-foreground">
            Description
          </h2>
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
        </section>
        {!task.parentId && (
          <section className="border-b border-border py-4 [&_.task-row]:min-h-8 [&_.task-row]:gap-2 [&_.task-row]:pl-0 [&_.task-row>div:first-of-type>span]:text-xs">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-muted-foreground [&_small]:text-signal">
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
                  showChildren={false}
                />
              ))}
            </SortableContext>
            <Form
              className="mt-1 flex min-h-8 items-center gap-2 text-muted-foreground [&_input]:h-8 [&_input]:w-full [&_input]:border-0 [&_input]:bg-transparent [&_input]:px-0 [&_input]:text-xs [&_input]:shadow-none [&_input]:focus-visible:ring-0"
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
        <Button
          variant="ghost"
          className="min-h-10 w-full justify-start gap-2 rounded-none border-b border-border px-0 text-xs text-muted-foreground [&>span]:mr-auto [&>strong]:font-medium [&>strong]:text-foreground"
          onClick={onRepeat}
        >
          <Repeat2 size={15} />
          <span>Repeat</span>
          <strong>
            {task.seriesId ? 'Repeating task' : 'Does not repeat'}
          </strong>
          <ChevronDown size={13} />
        </Button>
        <p
          className="mt-5 text-[13px] text-muted-foreground empty:hidden"
          aria-live="polite"
        >
          {draft !== null && draft !== task.title
            ? 'Editing title…'
            : saveState}
        </p>
      </CardContent>
      <CardFooter className="flex h-11 items-center justify-between border-t border-border bg-transparent px-5 text-[13px] text-muted-foreground tabular-nums max-[767px]:px-0">
        <ActionMenu label="Task actions" actions={actions(task)}>
          <MoreHorizontal size={18} />
        </ActionMenu>
        <span>Updated {new Date(task.updatedAt).toLocaleDateString()}</span>
      </CardFooter>
    </Card>
  );
}
