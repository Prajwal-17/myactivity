import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  TrashedTaskResource,
  TrashDestination,
} from '@myactivity/shared/domain';
import { nestTasks } from '@myactivity/shared/domain/task-resources';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';

type TrashData = {
  tasks: TrashedTaskResource[];
  hasAttachments: Record<string, boolean>;
};
type Change =
  | { kind: 'empty' }
  | { kind: 'purge'; id: string; deletedAt: string }
  | {
      kind: 'restore';
      id: string;
      deletedAt: string;
      target: TrashDestination | { destination: 'original' };
    };

export function useTrash() {
  const { api, user } = useAuth();
  const workspace = useWorkspace();
  const client = useQueryClient();
  const key = ['account', user?.id, 'trash'];
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) =>
      api.request<TrashData>('/tasks?view=trash', { signal }),
    enabled: !!user && workspace.online,
  });
  const mutation = useMutation({
    mutationFn: async (change: Change) => {
      if (!workspace.online) throw new Error('Reconnect to change Trash.');
      if (workspace.pending)
        throw new Error('Wait for pending changes to sync, then try again.');
      if (query.isError || !query.data)
        throw new Error('Refresh Trash before making changes.');
      if (change.kind === 'empty')
        return api.request('/tasks/trash/items', { method: 'DELETE' });
      if (change.kind === 'purge')
        return api.request('/tasks/purge', {
          method: 'POST',
          body: JSON.stringify({
            source: 'trash',
            id: change.id,
            deletedAt: change.deletedAt,
          }),
        });
      return api.request(
        '/tasks/' + encodeURIComponent(change.id) + '/restore',
        {
          method: 'POST',
          body: JSON.stringify({
            ...change.target,
            deletedAt: change.deletedAt,
          }),
        },
      );
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: key });
      await workspace.refresh();
    },
  });
  const rows = query.data?.tasks ?? [];
  const trees = new Map(nestTasks(rows).map((task) => [task.id, task]));
  return {
    items: rows.flatMap((row) =>
      row.deletedAt && trees.has(row.id)
        ? [
            {
              task: trees.get(row.id)!,
              deletedAt: row.deletedAt,
              hasAttachments: query.data?.hasAttachments?.[row.id] ?? false,
            },
          ]
        : [],
    ),
    loading: query.isPending && workspace.online,
    unavailable: !query.data && (!workspace.online || query.isError),
    stale: !!query.data && (query.isError || !workspace.online),
    waitingForSync: workspace.pending > 0,
    canChange:
      workspace.online &&
      !workspace.pending &&
      !mutation.isPending &&
      !!query.data &&
      !query.isError &&
      !query.isFetching,
    error: mutation.error instanceof Error ? mutation.error.message : null,
    retry: () => void query.refetch(),
    change: (change: Change) => mutation.mutateAsync(change),
  };
}
export type TrashItem = ReturnType<typeof useTrash>['items'][number];
