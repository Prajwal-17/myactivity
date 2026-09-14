'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  dateKey,
  descendants,
  nextPosition,
  type Task,
  type TaskPatch,
} from '@/lib/tasks';

type Job =
  | { kind: 'create'; task: Task }
  | { kind: 'patch'; id: string; patch: TaskPatch }
  | { kind: 'delete'; id: string };
export function usePlanner(week: string) {
  const [tasks, setTasks] = useState<Task[]>([]),
    [loading, setLoading] = useState(true),
    [saving, setSaving] = useState(false),
    [error, setError] = useState('');
  const tasksRef = useRef<Task[]>([]),
    revisions = useRef(new Map<string, number>()),
    jobs = useRef<Job[]>([]),
    running = useRef(false),
    weekRef = useRef(week),
    mounted = useRef(true);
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
    async (signal?: AbortSignal) => {
      if (jobs.current.length) return;
      setLoading(true);
      setError('');
      try {
        const r = await fetch(`/api/tasks?week=${week}`, { signal });
        const data = (await r.json()) as { tasks: Task[]; error?: string };
        if (!r.ok) throw new Error(data.error || 'Could not load your week.');
        if (signal?.aborted) return;
        data.tasks.forEach((t: Task) =>
          revisions.current.set(t.id, t.revision),
        );
        replace(data.tasks);
      } catch (e) {
        if (!(e instanceof DOMException && e.name === 'AbortError'))
          setError(
            e instanceof Error ? e.message : 'Could not load your week.',
          );
      } finally {
        if (!signal?.aborted) setLoading(false);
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
  const flush = useCallback(async () => {
    if (running.current) return;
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
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(job.task),
          });
        else if (job.kind === 'patch')
          r = await fetch(`/api/tasks/${job.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...job.patch,
              revision: revisions.current.get(job.id) ?? 0,
            }),
          });
        else
          r = await fetch(
            `/api/tasks/${job.id}?revision=${revisions.current.get(job.id) ?? 0}`,
            { method: 'DELETE' },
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
      jobs.current.push(job);
      void flush();
    },
    [flush],
  );
  const create = useCallback(
    (parentId: string | null = null, afterId?: string, title = '') => {
      const now = new Date().toISOString();
      const task: Task = {
        id: crypto.randomUUID(),
        week: weekRef.current,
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
      const subtree = moving
        ? new Set(descendants(tasksRef.current, id).map((t) => t.id))
        : new Set<string>();
      replace(
        tasksRef.current.map((t) => {
          if (t.id !== id)
            return subtree.has(t.id) ? { ...t, week: patch.week! } : t;
          const next = { ...t, ...patch, updatedAt: new Date().toISOString() };
          if (moving && patch.parentId === undefined) next.parentId = null;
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
  const remove = useCallback(
    (id: string) => {
      const ids = new Set(descendants(tasksRef.current, id).map((t) => t.id));
      replace(tasksRef.current.filter((t) => !ids.has(t.id)));
      enqueue({ kind: 'delete', id });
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
        void load();
    };
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [load]);
  return {
    tasks: tasks.filter((t) => t.week === week),
    tasksRef,
    create,
    patch,
    remove,
    loading,
    saving,
    error,
    retry: () => (jobs.current.length ? void flush() : void load()),
    hasPending: () => jobs.current.length > 0,
  };
}
