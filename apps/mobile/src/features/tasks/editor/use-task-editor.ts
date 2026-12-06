import { useEffect, useRef, useState } from 'react';
import { useNavigation, useRouter } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import * as Crypto from 'expo-crypto';
import { taskWriteSchema, type Task } from '@myactivity/shared/domain';
import { reorderVisibleTasks } from '@myactivity/shared/domain/task-order';
import { useAuth } from '@/features/auth/auth-context';
import { discardStagedFiles } from '@/features/attachments/staged-files';
import { useConfirm } from '@/providers/ConfirmDialogProvider';
import { useDraftGuard } from '@/lib/use-draft-guard';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { findTask, removeTask } from '../task-actions';
import { prepareDraftSubtasks, saveTask } from '../save-task';
import { useTaskAutosave } from './use-task-autosave';

export type TaskEditorProps = {
  existing?: Task;
  date?: string;
  projectId?: string;
  parentId?: string;
  list?: 'inbox' | 'anytime' | 'someday';
  sectionId?: string;
  onClose?: () => void;
};
export type TaskFormValues = z.infer<typeof taskWriteSchema>;

export function useTaskEditor({
  existing,
  date,
  projectId,
  parentId,
  list,
  sectionId,
  onClose,
}: TaskEditorProps) {
  const workspace = useWorkspace();
  const confirm = useConfirm();
  const { session } = useAuth();
  const navigation = useNavigation();
  const router = useRouter();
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
          headingId: existing.headingId,
          date: existing.date,
          undatedList: existing.undatedList,
          time: existing.time,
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
          headingId: sectionId ?? null,
          date: date ?? null,
          undatedList:
            !date && !projectId && !parentId && list !== 'inbox'
              ? (list ?? null)
              : null,
          time: null,
          completedAt: null,
          position: 0,
        },
  });
  const autosave = useTaskAutosave(existing?.id, form);
  const [leaving, setLeaving] = useState(false);
  const exitAction = useRef<(() => void) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  const [attachmentDirty, setAttachmentDirty] = useState(false);
  const [attachmentBusy, setAttachmentBusy] = useState(false);
  const [subtaskDirty, setSubtaskDirty] = useState(false);
  const [draftSubtasks, setDraftSubtasks] = useState<Task['subtasks']>([]);
  const [subtaskBusy, setSubtaskBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const busy =
    form.formState.isSubmitting || deleting || subtaskBusy || attachmentBusy;
  const disabled = busy || !workspace.ready || !autosave.ready;
  const { cancel, finish } = useDraftGuard(
    !existing &&
      (form.formState.isDirty ||
        subtaskDirty ||
        attachmentDirty ||
        draftSubtasks.some((child) => !!child.title.trim())),
    busy,
    '/(tabs)/today',
    async () => {
      if (session && !existing && attachmentDirty)
        await discardStagedFiles(session, newId);
    },
    !onClose,
  );
  usePreventRemove(!!existing && !leaving, ({ data }) => {
    if (busy || !autosave.ready) return;
    const leave = () => {
      void autosave.flush().then((saved) => {
        if (saved && mounted.current) {
          exitAction.current = () => navigation.dispatch(data.action);
          setLeaving(true);
        }
      });
    };
    if (subtaskDirty) {
      confirm({
        title: 'Discard subtask draft?',
        message: 'The unfinished subtask will be lost.',
        icon: 'discard',
        cancelLabel: 'Keep editing',
        confirmLabel: 'Discard',
        onConfirm: leave,
      });
    } else leave();
  });
  useEffect(() => {
    if (!leaving) return;
    const frame = requestAnimationFrame(() => exitAction.current?.());
    return () => cancelAnimationFrame(frame);
  }, [leaving]);
  async function done(afterClose?: () => void) {
    if (await autosave.flush()) {
      if (onClose) {
        onClose();
        afterClose?.();
        return;
      }
      exitAction.current = () => {
        if (router.canGoBack()) router.back();
        else router.replace('/(tabs)/today');
      };
      setLeaving(true);
    }
  }
  const current = findTask(workspace, existing?.id ?? newId);
  async function save(values: TaskFormValues) {
    setError(null);
    try {
      const task: Task = {
        ...values,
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
      title: 'Move task to Trash?',
      message: 'You can restore this task and its subtasks from Trash.',
      icon: 'delete',
      confirmLabel: 'Move to Trash',
      onConfirm: () => {
        setDeleting(true);
        void autosave
          .flush()
          .then((saved) => {
            if (!saved) throw new Error('Could not save the pending changes.');
            return workspace
              .commit((previous) => removeTask(previous, existing.id))
              .then((saved) => {
                if (saved && mounted.current && navigation.isFocused()) {
                  if (onClose) {
                    onClose();
                    return;
                  }
                  exitAction.current = () => {
                    if (router.canGoBack()) router.back();
                    else router.replace('/(tabs)/today');
                  };
                  setLeaving(true);
                } else if (mounted.current)
                  setError('Could not delete this task. Please retry.');
              })
              .finally(() => {
                if (mounted.current) setDeleting(false);
              });
          })
          .catch((cause) => {
            if (mounted.current) {
              setError(
                cause instanceof Error
                  ? cause.message
                  : 'Could not delete this task.',
              );
              setDeleting(false);
            }
          });
      },
    });
  }
  async function move(offset: number) {
    if (!existing || !(await autosave.flush())) return;
    await workspace.commit((previous) => {
      const latest = findTask(previous, existing.id);
      if (!latest) return previous;
      if (latest.parentId)
        return {
          ...previous,
          tasks: previous.tasks.map((task) => {
            if (task.id !== latest.parentId) return task;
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
        (task) => task.projectId === latest.projectId,
      );
      const index = peers.findIndex((task) => task.id === existing.id);
      const over = index < 0 ? undefined : peers[index + offset];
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
    error: error ?? autosave.error,
    retry: autosave.retry,
    saving: autosave.saving,
    done,
    busy,
    disabled,
    deleting,
    subtaskDirty,
    setSubtaskDirty,
    setAttachmentDirty,
    setAttachmentBusy,
    attachmentBusy,
    setSubtaskBusy,
    draftSubtasks,
    setDraftSubtasks,
    cancel,
    save,
    remove,
    move,
  };
}
