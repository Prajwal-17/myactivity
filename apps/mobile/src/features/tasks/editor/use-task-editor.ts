import { useEffect, useRef, useState } from 'react';
import { useNavigation } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import * as Crypto from 'expo-crypto';
import { taskWriteSchema, type Task } from '@myactivity/shared/domain';
import { reorderVisibleTasks } from '@myactivity/shared/domain/task-order';
import { useConfirm } from '@/providers/ConfirmDialogProvider';
import { useDraftGuard } from '@/lib/use-draft-guard';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { findTask, removeTask } from '../task-actions';
import { prepareDraftSubtasks, saveTask } from '../save-task';

export type TaskEditorProps = {
  existing?: Task;
  date?: string;
  projectId?: string;
  parentId?: string;
};
export type TaskFormValues = z.infer<typeof taskWriteSchema>;

export function useTaskEditor({
  existing,
  date,
  projectId,
  parentId,
}: TaskEditorProps) {
  const workspace = useWorkspace();
  const confirm = useConfirm();
  const navigation = useNavigation();
  const [newId] = useState(() => Crypto.randomUUID());
  const parent = workspace.tasks.find((task) => task.id === parentId);
  const form = useForm<TaskFormValues>({
    resolver: zodResolver(taskWriteSchema),
    defaultValues: existing
      ? {
          id: existing.id,
          title: existing.title,
          notes: existing.notes,
          projectId: existing.projectId,
          parentId: existing.parentId,
          date: existing.date,
          time: existing.time,
          end_time: existing.end_time,
          completedAt: existing.completedAt
            ? new Date(existing.completedAt).toISOString()
            : null,
          position: existing.position,
        }
      : {
          id: newId,
          title: '',
          notes: '',
          projectId: parent?.projectId ?? projectId ?? null,
          parentId: parentId ?? null,
          date: date ?? null,
          time: null,
          completedAt: null,
          position: 0,
        },
  });
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  const [subtaskDirty, setSubtaskDirty] = useState(false);
  const [draftSubtasks, setDraftSubtasks] = useState<Task['subtasks']>([]);
  const [subtaskBusy, setSubtaskBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const busy = form.formState.isSubmitting || deleting || subtaskBusy;
  const disabled = busy || !workspace.ready;
  const { cancel, finish } = useDraftGuard(
    form.formState.isDirty ||
      subtaskDirty ||
      draftSubtasks.some((child) => !!child.title.trim()),
    busy,
  );
  const current = findTask(workspace, existing?.id ?? newId);
  async function save(values: TaskFormValues) {
    setError(null);
    try {
      const task: Task = {
        ...values,
        end_time:
          values.time === current?.time ? (current?.end_time ?? null) : null,
        createdAt: current?.createdAt ?? Date.now(),
        completedAt: values.completedAt ? Date.parse(values.completedAt) : null,
        done: !!values.completedAt,
        subtasks: existing
          ? (current?.subtasks ?? [])
          : prepareDraftSubtasks(draftSubtasks, values.id, values.projectId),
      };
      const saved = await workspace.commit(
        (previous) => saveTask(previous, task),
        task.id,
      );
      if (saved && mounted.current && navigation.isFocused()) {
        form.reset(values);
        finish();
      } else if (mounted.current)
        setError(
          'Could not save. Your draft is still here. Reconnect and retry.',
        );
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Could not save. Please retry.',
      );
    }
  }
  function remove() {
    if (!existing) return;
    confirm({
      title: 'Delete task?',
      message:
        'This task, its subtasks, and attached files will be permanently deleted.',
      icon: 'delete',
      confirmLabel: 'Delete task',
      onConfirm: () => {
        setDeleting(true);
        void workspace
          .commit((previous) => removeTask(previous, existing.id))
          .then((saved) => {
            if (saved && mounted.current && navigation.isFocused()) {
              form.reset();
              finish();
            } else if (mounted.current)
              setError('Could not delete this task. Please retry.');
          })
          .finally(() => {
            if (mounted.current) setDeleting(false);
          });
      },
    });
  }
  async function move(offset: number) {
    if (!existing) return;
    await workspace.commit((previous) => {
      if (existing.parentId)
        return {
          ...previous,
          tasks: previous.tasks.map((task) => {
            if (task.id !== existing.parentId) return task;
            const children = [...task.subtasks];
            const index = children.findIndex(
              (child) => child.id === existing.id,
            );
            const to = index + offset;
            if (to < 0 || to >= children.length) return task;
            const [child] = children.splice(index, 1);
            children.splice(to, 0, child);
            return { ...task, subtasks: children };
          }),
        };
      const peers = previous.tasks.filter(
        (task) => task.projectId === existing.projectId,
      );
      const index = peers.findIndex((task) => task.id === existing.id);
      const over = peers[index + offset];
      return over
        ? {
            ...previous,
            tasks: reorderVisibleTasks(
              previous.tasks,
              peers.map((task) => task.id),
              existing.id,
              over.id,
            ),
          }
        : previous;
    }, existing.id);
  }
  return {
    form,
    current,
    error,
    busy,
    disabled,
    deleting,
    subtaskDirty,
    setSubtaskDirty,
    setSubtaskBusy,
    draftSubtasks,
    setDraftSubtasks,
    cancel,
    save,
    remove,
    move,
  };
}
