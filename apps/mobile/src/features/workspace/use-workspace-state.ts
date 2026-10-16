import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import {
  focusManager,
  onlineManager,
  useQuery,
  type QueryClient,
} from '@tanstack/react-query';
import { resourceQueries } from '@myactivity/shared/api';
import { persistWorkspaceChange } from '@myactivity/shared/api/persistence';
import { nestTasks } from '@myactivity/shared/domain/task-resources';
import {
  applyWorkspaceChange,
  normalizeOrder,
  workspaceChange,
  WorkspaceSync,
} from '@myactivity/shared/domain/workspace-sync';
import type { Workspace } from '@myactivity/shared/domain';
import { useAuth } from '@/features/auth/auth-context';
import type { Failure, WorkspaceValue } from './workspace-context';

const empty: Workspace = { tasks: [], projects: [] };

export function useWorkspaceState(client: QueryClient): WorkspaceValue {
  const { api, user } = useAuth();
  const query = useQuery(resourceQueries(api, user!.id).workspace());
  const [workspace, setWorkspace] = useState(empty);
  const current = useRef(empty);
  const sync = useRef<WorkspaceSync | null>(null);
  const pendingRef = useRef(0);
  const [pending, setPending] = useState(0);
  const [failures, setFailures] = useState<Failure[]>([]);
  const [online, setOnline] = useState(true);
  const [hasAttachments, setFlags] = useState<Record<string, boolean>>({});
  const sequence = useRef(0);
  useEffect(() => {
    const update = (connected: boolean) => {
      setOnline(connected);
      onlineManager.setOnline(connected);
    };
    if (Platform.OS === 'web') {
      const refresh = () => update(navigator.onLine);
      refresh();
      window.addEventListener('online', refresh);
      window.addEventListener('offline', refresh);
      return () => {
        window.removeEventListener('online', refresh);
        window.removeEventListener('offline', refresh);
      };
    }
    return NetInfo.addEventListener((state) => {
      const connected =
        state.isConnected !== false && state.isInternetReachable !== false;
      update(connected);
    });
  }, []);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      focusManager.setFocused(state === 'active');
      if (state === 'active' && pendingRef.current === 0) void query.refetch();
    });
    return () => subscription.remove();
  }, [query.refetch]);
  useEffect(() => {
    if (!query.data || pendingRef.current > 0) return;
    const next = {
      projects: query.data.projects,
      tasks: nestTasks(query.data.tasks),
    };
    current.current = next;
    setWorkspace(next);
    setFlags(query.data.hasAttachments);
    sync.current = new WorkspaceSync(
      next,
      (change, saved) => persistWorkspaceChange(change, saved, api.request),
      (value, count) => {
        current.current = value;
        pendingRef.current = count;
        setWorkspace(value);
        setPending(count);
      },
      (error, change) =>
        setFailures((previous) => [
          ...previous,
          {
            id: ++sequence.current,
            message:
              error instanceof Error
                ? error.message
                : 'Could not save. Please retry.',
            change,
          },
        ]),
    );
  }, [query.data, api]);
  const commit = useCallback(
    async (transform: (value: Workspace) => Workspace, movedId?: string) => {
      if (!online || !sync.current) return false;
      await client.cancelQueries({
        queryKey: resourceQueries(api, user!.id).workspace().queryKey,
      });
      const before = current.current;
      const next = normalizeOrder(before, transform(before), movedId);
      return sync.current.enqueue(workspaceChange(before, next));
    },
    [online, client, api, user],
  );
  async function retry(failure: Failure) {
    if (!online) return false;
    setFailures((previous) =>
      previous.filter((item) => item.id !== failure.id),
    );
    return commit((value) => applyWorkspaceChange(value, failure.change));
  }
  async function refresh() {
    if (pendingRef.current === 0 && online) await query.refetch();
  }
  useEffect(() => {
    if (online && sync.current && pendingRef.current === 0)
      void query.refetch();
  }, [online]);
  return {
    ...workspace,
    ready: !!sync.current,
    loading: query.isFetching,
    error: query.error?.message ?? null,
    online,
    pending,
    failures,
    hasAttachments,
    commit,
    retry,
    refresh,
    setAttachmentFlag: (id, value) =>
      setFlags((previous) => ({ ...previous, [id]: value })),
  };
}
