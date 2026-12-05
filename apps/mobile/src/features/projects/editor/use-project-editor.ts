import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '@/features/auth/auth-context';
import { backend } from '@/lib/config';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useForm, useWatch } from 'react-hook-form';
import * as Crypto from 'expo-crypto';
import { projectWriteSchema, type Project } from '@myactivity/shared/domain';
import { useConfirm } from '@/providers/ConfirmDialogProvider';
import { useWorkspace } from '@/features/workspace/workspace-context';

export function useProjectEditor(existing?: Project) {
  const workspace = useWorkspace();
  const confirm = useConfirm();
  const { user, generation } = useAuth();
  const existingId = existing?.id;
  const recoveryKey = user
    ? `myactivity.project-draft:${backend.origin}:${user.id}:${existingId ?? 'new'}`
    : null;
  const storage = useRef<Promise<void>>(Promise.resolve());
  const recoveryLoading = useRef(true);
  const active = useRef(true);
  const [recovering, setRecovering] = useState(true);
  const router = useRouter();
  const navigation = useNavigation();
  const [newId] = useState(() => Crypto.randomUUID());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const created = useRef(!!existing);
  const deleted = useRef(false);
  const initial = useRef(
    existing ??
      ({ id: newId, name: '', color: 'blue', archived: false } as Project),
  );
  const savedFields = useRef(initial.current);
  const latestWorkspace = useRef(workspace);
  latestWorkspace.current = workspace;
  const pending = useRef<Promise<boolean>>(Promise.resolve(true));
  const form = useForm<Project>({ defaultValues: initial.current });
  const values = useWatch({ control: form.control }) as Project;
  const latest = useRef(values);
  latest.current = values;
  const persist = useCallback(
    (draft: Project | null) => {
      if (!recoveryKey) return Promise.resolve();
      const snapshot = draft
        ? JSON.stringify({ draft, base: savedFields.current })
        : null;
      const operation = storage.current
        .catch(() => {})
        .then(() =>
          snapshot
            ? AsyncStorage.setItem(recoveryKey, snapshot)
            : AsyncStorage.removeItem(recoveryKey),
        );
      storage.current = operation;
      return operation;
    },
    [recoveryKey],
  );
  const dirty = JSON.stringify(values) !== JSON.stringify(savedFields.current);
  const flush = useCallback(async () => {
    if (recoveryLoading.current) return false;
    const draft = { ...form.getValues() };
    if (!projectWriteSchema.safeParse(draft).success)
      return !draft.name.trim() && !created.current;
    pending.current = pending.current
      .then(async () => {
        if (deleted.current) return true;
        const old = savedFields.current;
        const patch: Partial<Project> = {};
        for (const key of [
          'name',
          'description',
          'color',
          'archived',
        ] as const) {
          if (draft[key] !== old[key])
            Object.assign(patch, { [key]: draft[key] });
        }
        if (created.current && !Object.keys(patch).length) return true;
        await storage.current;
        if (!active.current) return false;
        const wasCreated = created.current;
        const ok = await latestWorkspace.current.commit((previous) => {
          const found = previous.projects.some(
            (project) => project.id === draft.id,
          );
          if (wasCreated && !found) return previous;
          return {
            ...previous,
            projects: found
              ? previous.projects.map((project) =>
                  project.id === draft.id ? { ...project, ...patch } : project,
                )
              : [...previous.projects, draft],
          };
        });
        if (ok) {
          created.current = true;
          savedFields.current = draft;
          const current = form.getValues();
          await persist(
            JSON.stringify(current) === JSON.stringify(draft) ? null : current,
          );
          setError(null);
        } else setError('Could not save. Your changes are still here. Retry.');
        return ok;
      })
      .catch(() => {
        setError('Could not save. Your changes are still here. Retry.');
        return false;
      });
    return pending.current;
  }, [persist, form]);
  useEffect(() => {
    let cancelled = false;
    active.current = true;
    recoveryLoading.current = true;
    if (!recoveryKey) {
      recoveryLoading.current = false;
      setRecovering(false);
      return () => {
        cancelled = true;
        active.current = false;
      };
    }
    setRecovering(true);
    void AsyncStorage.getItem(recoveryKey)
      .then((raw) => {
        if (cancelled || !active.current) return;
        if (raw) {
          const { draft, base } = JSON.parse(raw) as {
            draft: Project;
            base: Project;
          };
          if (draft?.id && base && (!existingId || draft.id === existingId)) {
            const restored = { ...initial.current, id: draft.id };
            for (const field of [
              'name',
              'description',
              'color',
              'archived',
            ] as const) {
              if (draft[field] !== base[field])
                Object.assign(restored, { [field]: draft[field] });
            }
            form.reset(restored);
          }
        }
        recoveryLoading.current = false;
        setRecovering(false);
      })
      .catch(() => {
        if (!cancelled && active.current)
          setError('Could not read the recovery draft.');
      });
    return () => {
      cancelled = true;
      active.current = false;
    };
  }, [recoveryKey, generation, form, existingId]);
  useEffect(() => {
    const subscription = form.watch((draft) => {
      if (!recoveryLoading.current && active.current)
        void persist(draft as Project).catch(() =>
          setError('Could not save the recovery draft.'),
        );
    });
    return () => subscription.unsubscribe();
  }, [form, persist]);
  useEffect(() => {
    if (recovering || !dirty || !values.name?.trim()) return;
    const timer = setTimeout(() => void flush(), 500);
    return () => clearTimeout(timer);
  }, [
    dirty,
    values.name,
    values.description,
    values.color,
    values.archived,
    flush,
    recovering,
  ]);
  useEffect(() => {
    const interval = setInterval(() => {
      if (latest.current.name?.trim()) void flush();
    }, 2000);
    return () => clearInterval(interval);
  }, [flush]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') void flush();
    });
    return () => sub.remove();
  }, [flush]);
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return;
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          if (router.canGoBack()) return false;
          if (!busy && !recovering) router.replace('/(tabs)/projects');
          return true;
        },
      );
      return () => subscription.remove();
    }, [router, busy, recovering]),
  );
  usePreventRemove(!leaving && (dirty || busy || recovering), ({ data }) => {
    if (busy || recovering) return;
    setBusy(true);
    void flush().then((ok) => {
      setBusy(false);
      if (ok) {
        setLeaving(true);
        requestAnimationFrame(() => navigation.dispatch(data.action));
      } else setError('Could not save. Your changes are still here. Retry.');
    });
  });
  function cancel() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/projects');
  }
  async function move(offset: number) {
    await workspace.commit((previous) => {
      const projects = [...previous.projects];
      const index = projects.findIndex(
        (project) => project.id === initial.current.id,
      );
      const next = index + offset;
      if (index < 0 || next < 0 || next >= projects.length) return previous;
      const [project] = projects.splice(index, 1);
      projects.splice(next, 0, project);
      return { ...previous, projects };
    });
  }
  function remove() {
    if (!created.current) return;
    confirm({
      title: 'Delete project?',
      message:
        'The project will be deleted. Its tasks will be kept without a project.',
      icon: 'delete',
      confirmLabel: 'Delete project',
      onConfirm: () => {
        deleted.current = true;
        setBusy(true);
        void pending.current
          .then(() =>
            workspace.commit((previous) => ({
              projects: previous.projects.filter(
                (project) => project.id !== initial.current.id,
              ),
              tasks: previous.tasks.map((task) =>
                task.projectId === initial.current.id
                  ? { ...task, projectId: null, headingId: null }
                  : task,
              ),
            })),
          )
          .then((ok) => {
            setBusy(false);
            if (ok) {
              setLeaving(true);
              requestAnimationFrame(() => router.dismissTo('/(tabs)/projects'));
            } else {
              deleted.current = false;
              setError('Could not delete the project. Please retry.');
            }
          });
      },
    });
  }
  return {
    form,
    error,
    busy: busy || recovering,
    disabled: busy || recovering || !workspace.ready,
    cancel,
    save: flush,
    move,
    remove,
  };
}
