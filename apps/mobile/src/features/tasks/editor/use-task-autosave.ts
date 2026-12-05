import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { UseFormReturn } from 'react-hook-form';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { backend } from '@/lib/config';
import { applyTaskEdit } from '../save-task';
import type { TaskFormValues } from './use-task-editor';

type Field = Exclude<keyof TaskFormValues, 'id' | 'position'>;
type Patch = Partial<Pick<TaskFormValues, Field>>;
const fields: Field[] = [
  'title',
  'notes',
  'projectId',
  'parentId',
  'headingId',
  'date',
  'undatedList',
  'time',
  'completedAt',
];

/** Pending fields are written to account-scoped recovery before they enter the outbox. */
export function useTaskAutosave(
  id: string | undefined,
  form: UseFormReturn<TaskFormValues>,
) {
  const { user, generation, session } = useAuth();
  const workspace = useWorkspace();
  const workspaceRef = useRef(workspace);
  workspaceRef.current = workspace;
  const key =
    id && user
      ? `myactivity.task-draft:${backend.origin}:${user.id}:${id}`
      : null;
  const pending = useRef<Patch>({});
  const storage = useRef<Promise<void>>(Promise.resolve());
  const running = useRef<Promise<boolean> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const active = useRef(true);
  const scope = useRef(0);
  const loading = useRef(!!key);
  const [ready, setReady] = useState(!key);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [recoveryAttempt, setRecoveryAttempt] = useState(0);

  const persist = useCallback(
    (patch: Patch) => {
      if (!key) return Promise.resolve();
      const snapshot = JSON.stringify(patch);
      const hasFields = Object.keys(patch).length > 0;
      const operation = storage.current
        .catch(() => {})
        .then(() =>
          hasFields
            ? AsyncStorage.setItem(key, snapshot)
            : AsyncStorage.removeItem(key),
        );
      storage.current = operation;
      return operation;
    },
    [key],
  );

  const flush = useCallback(async (): Promise<boolean> => {
    if (!id || !key) return true;
    if (running.current) {
      if (!(await running.current)) return false;
      if (Object.keys(pending.current).length) return flush();
      return true;
    }
    if (timer.current) clearTimeout(timer.current);
    const token = scope.current;
    const patch = { ...pending.current };
    if (!Object.keys(patch).length) return true;
    if (patch.title !== undefined && !patch.title.trim()) {
      if (active.current) setError('Enter a task title before closing.');
      return false;
    }
    const operation = (async () => {
      if (active.current) setSaving(true);
      try {
        await persist({ ...pending.current });
        if (!active.current || scope.current !== token) return false;
        session?.assertActive();
        const saved = await workspaceRef.current.commit(
          (previous) => applyTaskEdit(previous, id, patch),
          id,
        );
        if (!active.current || scope.current !== token) return false;
        if (!saved) throw new Error('Could not save on this device.');
        for (const field of fields) {
          if (field in patch && pending.current[field] === patch[field])
            delete pending.current[field];
        }
        await persist(pending.current);
        if (active.current) setError(null);
        return true;
      } catch (cause) {
        if (active.current)
          setError(
            cause instanceof Error
              ? cause.message
              : 'Could not save on this device.',
          );
        return false;
      } finally {
        if (active.current) setSaving(false);
      }
    })();
    running.current = operation;
    const result = await operation;
    running.current = null;
    if (result && Object.keys(pending.current).length) return flush();
    return result;
  }, [id, key, persist, session]);

  useEffect(() => {
    active.current = true;
    const token = ++scope.current;
    pending.current = {};
    loading.current = !!key;
    if (!key) {
      setReady(true);
      return () => {
        active.current = false;
        scope.current++;
      };
    }
    setReady(false);
    void AsyncStorage.getItem(key)
      .then((raw) => {
        if (!active.current || scope.current !== token) return;
        if (raw) {
          const value = JSON.parse(raw) as Patch;
          for (const field of fields) {
            if (Object.prototype.hasOwnProperty.call(value, field)) {
              // The durable outbox may already contain this patch after a crash.
              const current = form.getValues(field);
              if (current !== value[field]) {
                Object.assign(pending.current, { [field]: value[field] });
                form.setValue(field, value[field] as never, {
                  shouldDirty: true,
                });
              }
            }
          }
          void persist(pending.current).catch(() =>
            setError('Could not update the recovery draft.'),
          );
        }
        loading.current = false;
        setReady(true);
        if (Object.keys(pending.current).length)
          timer.current = setTimeout(() => void flush(), 400);
      })
      .catch(() => {
        if (active.current && scope.current === token) {
          setError('Could not read the recovery draft.');
          setReady(false);
        }
      });
    return () => {
      active.current = false;
      scope.current++;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [key, generation, form, persist, flush, recoveryAttempt]);

  useEffect(() => {
    if (!id) return;
    const subscription = form.watch((values, info) => {
      if (loading.current || !info.name || !fields.includes(info.name as Field))
        return;
      const field = info.name as Field;
      Object.assign(pending.current, { [field]: values[field] });
      void persist(pending.current).catch(() => {
        if (active.current) setError('Could not save the recovery draft.');
      });
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), 400);
    });
    const interval = setInterval(() => {
      if (Object.keys(pending.current).length) void flush();
    }, 3000);
    const app = AppState.addEventListener('change', (state) => {
      if (state !== 'active') void flush();
    });
    return () => {
      subscription.unsubscribe();
      clearInterval(interval);
      app.remove();
    };
  }, [id, form, persist, flush]);

  return {
    ready,
    error,
    saving,
    flush,
    retry: () => {
      if (!ready) setRecoveryAttempt((value) => value + 1);
      else void flush();
    },
  };
}
