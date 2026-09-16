'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  dateKey,
  descendants,
  nextPosition,
  type Task,
  type TaskPatch,
} from '@/lib/tasks';

import {
  offlineFetch as fetch,
  watchOffline,
  undoOffline,
} from '@/lib/offline';
import { parseTaskPaste } from '@/lib/parse-task-paste';

// This short queue serializes writes into IndexedDB. Network retries live in the durable outbox.
// hasPending() only guards edits that have not reached browser storage yet.
type Job = (
  | { kind: 'create'; task: Task }
  | { kind: 'patch'; id: string; patch: TaskPatch }
  | { kind: 'delete'; id: string }
) & { actionId?: string };
export function usePlanner(week: string) {
  const [tasks, setTasks] = useState<Task[]>([]),
    [loading, setLoading] = useState(true),
    [saving, setSaving] = useState(false),
    [error, setError] = useState('');
  const tasksRef = useRef<Task[]>([]),
    revisions = useRef(new Map<string, number>()),
    jobs = useRef<Job[]>([]),
    running = useRef(false),
    paused = useRef(false),
    editVersion = useRef(0),
    loadVersion = useRef(0),
    weekRef = useRef(week),
    mounted = useRef(true);
  const actionId = useRef<string | null>(null);
  const batch = useCallback(<T>(action: () => T): T => {
    const previous = actionId.current;
    actionId.current ??= crypto.randomUUID();
    try {
      return action();
    } finally {
      actionId.current = previous;
    }
  }, []);
  const replace = useCallback((value: Task[]) => {
    tasksRef.current = value;
    if (mounted.current) setTasks(value);
  }, []);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const load = useCallback(
    async (signal?: AbortSignal, background = false) => {
      const editing = () => {
        const active = document.activeElement;
        return active?.tagName === 'TEXTAREA' || active?.tagName === 'INPUT';
      };
      if (jobs.current.length || (background && editing())) return;
      const requestVersion = ++loadVersion.current;
      const editsAtStart = editVersion.current;
      const isCurrent = () =>
        !signal?.aborted &&
        requestVersion === loadVersion.current &&
        week === weekRef.current;
      if (!background) setLoading(true);
      setError('');
      try {
        const r = await fetch(`/api/tasks?week=${week}`, { signal });
        const data = (await r.json()) as { tasks: Task[]; error?: string };
        if (!r.ok) throw new Error(data.error || 'Could not load your week.');
        if (
          !isCurrent() ||
          editsAtStart !== editVersion.current ||
          jobs.current.length ||
          (background && editing())
        )
          return;
        data.tasks.forEach((t: Task) =>
          revisions.current.set(t.id, t.revision),
        );
        replace(data.tasks);
      } catch (e) {
        if (
          isCurrent() &&
          editsAtStart === editVersion.current &&
          !(e instanceof DOMException && e.name === 'AbortError')
        )
          setError(
            e instanceof Error ? e.message : 'Could not load your week.',
          );
      } finally {
        if (isCurrent()) setLoading(false);
      }
    },
    [week, replace],
  );
  useEffect(() => {
    weekRef.current = week;
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) void load(controller.signal);
    });
    return () => controller.abort();
  }, [week, load]);
  const flush = useCallback(async (retry = false) => {
    if (running.current || (paused.current && !retry)) return;
    paused.current = false;
    running.current = true;
    setSaving(true);
    setError('');
    try {
      while (jobs.current.length) {
        const job = jobs.current[0];
        let r: Response;
        if (job.kind === 'create')
          r = await fetch('/api/tasks', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-ToDo-Action': job.actionId!,
            },
            body: JSON.stringify(job.task),
          });
        else if (job.kind === 'patch')
          r = await fetch(`/api/tasks/${job.id}`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              'X-ToDo-Action': job.actionId!,
            },
            body: JSON.stringify({
              ...job.patch,
              revision: revisions.current.get(job.id) ?? 0,
            }),
          });
        else
          r = await fetch(
            `/api/tasks/${job.id}?revision=${revisions.current.get(job.id) ?? 0}`,
            { method: 'DELETE', headers: { 'X-ToDo-Action': job.actionId! } },
          );
        const data = (await r.json()) as {
          task?: Task;
          tasks?: Task[];
          error?: string;
        };
        if (data.task) revisions.current.set(data.task.id, data.task.revision);
        if (!r.ok)
          throw new Error(data.error || 'Could not save your changes.');
        if (data.tasks)
          data.tasks.forEach((t: Task) =>
            revisions.current.set(t.id, t.revision),
          );
        jobs.current.shift();
      }
    } catch (e) {
      paused.current = true;
      setError(
        e instanceof Error
          ? e.message
          : 'You’re offline. Your changes are still here. Reconnect and retry.',
      );
    } finally {
      running.current = false;
      setSaving(false);
    }
  }, []);
  const enqueue = useCallback(
    (job: Job) => {
      job = { ...job, actionId: actionId.current || crypto.randomUUID() };
      editVersion.current += 1;
      const last = jobs.current.at(-1);
      if (
        job.kind === 'patch' &&
        last?.kind === 'patch' &&
        last.id === job.id &&
        (!actionId.current || last.actionId === job.actionId) &&
        !(running.current && jobs.current.length === 1)
      ) {
        jobs.current[jobs.current.length - 1] = {
          ...last,
          patch: { ...last.patch, ...job.patch },
        };
      } else jobs.current.push(job);
      void flush();
      return job.actionId!;
    },
    [flush],
  );
  const create = useCallback(
    (
      parentId: string | null = null,
      afterId?: string,
      title = '',
      targetWeek?: string,
      assignedDate: string | null = null,
    ) => {
      const parent = tasksRef.current.find((t) => t.id === parentId);
      if (parent?.parentId)
        throw new Error('Subtasks cannot contain more subtasks.');
      const now = new Date().toISOString();
      const task: Task = {
        id: crypto.randomUUID(),
        week:
          targetWeek ??
          tasksRef.current.find((t) => t.id === parentId)?.week ??
          weekRef.current,
        assignedDate: parent
          ? parent.assignedDate
          : (assignedDate ??
            ((targetWeek ?? weekRef.current) === 'someday'
              ? null
              : (targetWeek ?? weekRef.current))),
        parentId,
        title,
        notes: '',
        color: 'none',
        position: nextPosition(tasksRef.current, parentId, afterId),
        collapsed: 0,
        completedAt: null,
        completedDate: null,
        revision: 0,
        createdAt: now,
        updatedAt: now,
      };
      replace([...tasksRef.current, task]);
      enqueue({ kind: 'create', task });
      return task.id;
    },
    [replace, enqueue],
  );
  const patch = useCallback(
    (id: string, patch: TaskPatch) => {
      const old = tasksRef.current.find((t) => t.id === id);
      if (!old) return;
      const moving = patch.week && patch.week !== old.week;
      const subtree =
        moving || patch.assignedDate !== undefined
          ? new Set(descendants(tasksRef.current, id).map((t) => t.id))
          : new Set<string>();
      replace(
        tasksRef.current.map((t) => {
          if (t.id !== id)
            return subtree.has(t.id)
              ? {
                  ...t,
                  week: patch.week ?? t.week,
                  assignedDate: patch.assignedDate ?? null,
                }
              : t;
          const next = { ...t, ...patch, updatedAt: new Date().toISOString() };
          if (moving && patch.parentId === undefined) next.parentId = null;
          if (moving && patch.assignedDate === undefined)
            next.assignedDate = null;
          if (patch.completed !== undefined) {
            next.completedAt = patch.completed
              ? new Date().toISOString()
              : null;
            next.completedDate = patch.completed
              ? (patch.completedDate ?? dateKey(new Date()))
              : null;
          }
          return next;
        }),
      );
      enqueue({ kind: 'patch', id, patch });
    },
    [replace, enqueue],
  );
  const paste = useCallback(
    (
      text: string,
      parentId: string | null = null,
      targetWeek?: string,
      assignedDate: string | null = null,
    ) => {
      // Validate everything before enqueueing anything; a failed paste never partially imports.
      const parsed = parseTaskPaste(text);
      return batch(() => {
        const ids: string[] = [];
        for (const item of parsed) {
          const id = create(
            parentId,
            undefined,
            item.title,
            targetWeek,
            assignedDate,
          );
          ids.push(id);
          if (item.completed)
            patch(id, { completed: true, completedDate: dateKey(new Date()) });
        }
        return ids;
      });
    },
    [create, patch, batch],
  );
  const remove = useCallback(
    (id: string) => {
      const ids = new Set(descendants(tasksRef.current, id).map((t) => t.id));
      replace(tasksRef.current.filter((t) => !ids.has(t.id)));
      return enqueue({ kind: 'delete', id });
    },
    [replace, enqueue],
  );
  useEffect(() => {
    const prevent = (e: BeforeUnloadEvent) => {
      if (jobs.current.length) {
        e.preventDefault();
      }
    };
    const online = () => {
      if (jobs.current.length) void flush();
    };
    window.addEventListener('beforeunload', prevent);
    window.addEventListener('online', online);
    return () => {
      window.removeEventListener('beforeunload', prevent);
      window.removeEventListener('online', online);
    };
  }, [flush]);
  useEffect(() => {
    const refresh = () => {
      if (!jobs.current.length && document.visibilityState === 'visible')
        void load(undefined, true);
    };
    const unwatch = watchOffline(refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      unwatch();
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [load]);
  const undo = useCallback(
    async (action?: string) => {
      while (jobs.current.length || running.current) {
        if (paused.current)
          throw new Error('Finish saving the current change before undoing.');
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      const changed = await undoOffline(action);
      if (changed) await load();
      return changed;
    },
    [load],
  );
  return {
    undo,
    batch,
    tasks: tasks.filter((t) => t.week === week || t.week === 'someday'),
    tasksRef,
    create,
    paste,
    patch,
    remove,
    loading,
    saving,
    error,
    retry: () => (jobs.current.length ? void flush(true) : void load()),
    hasPending: () => jobs.current.length > 0,
  };
}
