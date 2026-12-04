import { useMutation, useQuery } from '@tanstack/react-query';
import type {
  TrashedTaskResource,
  TrashDestination,
} from '@myactivity/shared/domain';
import { nestTasks } from '@myactivity/shared/domain/task-resources';
import type { TaskPurge } from '@myactivity/shared/api/workspace-protocol';
import { queryClient, request, trashQueryKey } from '@/src/lib/query';
import { useStore } from '@/src/store';
import { toast } from 'sonner';

type TrashData = {
  tasks: TrashedTaskResource[];
  hasAttachments: Record<string, boolean>;
};

type TrashChange =
  | { kind: 'empty' }
  | { kind: 'purge'; target: TaskPurge }
  | {
      kind: 'move';
      id: string;
      deletedAt: string;
      target: TrashDestination;
    };

export function useTrash(enabled: boolean) {
  const account = useStore((state) => state.user?.id);
  const online = useStore((state) => state.online);
  const pending = useStore((state) => state.pendingCount);
  const key = trashQueryKey(account);
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) =>
      request<TrashData>('/tasks?view=trash', { signal }),
    enabled: enabled && Boolean(account),
  });
  const mutation = useMutation({
    networkMode: 'always',
    mutationFn: async (change: TrashChange) => {
      if (change.kind === 'purge')
        return useStore.getState().permanentlyDeleteTasks(change.target);
      if (change.kind === 'empty') {
        await request('/tasks/trash/items', { method: 'DELETE' });
        return;
      }
      await request('/tasks/' + encodeURIComponent(change.id) + '/restore', {
        method: 'POST',
        body: JSON.stringify({
          ...change.target,
          deletedAt: change.deletedAt,
        }),
      });
    },
    onSuccess: async (_, change) => {
      if (useStore.getState().user?.id !== account) return;
      if (change.kind === 'purge' && change.target.source === 'workspace')
        return;
      const removedId =
        change.kind === 'move'
          ? change.id
          : change.kind === 'purge' && change.target.source === 'trash'
            ? change.target.id
            : undefined;
      await queryClient.cancelQueries({ queryKey: key });
      if (useStore.getState().user?.id !== account) return;
      queryClient.setQueryData<TrashData>(
        key,
        (current) =>
          current && {
            ...current,
            tasks:
              change.kind === 'empty'
                ? []
                : current.tasks.filter(
                    (row) => row.id !== removedId && row.parentId !== removedId,
                  ),
          },
      );

      if (change.kind !== 'purge') void useStore.getState().refresh();
    },
    onError: (error) => toast.error(error.message),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: key });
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
              hasAttachments: query.data?.hasAttachments[row.id] ?? false,
            },
          ]
        : [],
    ),
    loading: query.isPending && online && !query.isError,
    unavailable: !query.data && (!online || query.isError),
    refreshFailed: Boolean(query.data && query.isError && online),
    waitingForSync: pending > 0,
    busy: mutation.isPending,
    canChange: online && !pending && !mutation.isPending && !query.isError,
    retry: () => {
      void query.refetch();
    },
    async change(change: TrashChange) {
      try {
        await mutation.mutateAsync(change);
        return true;
      } catch {
        return false;
      }
    },
  };
}

export type TrashItem = ReturnType<typeof useTrash>['items'][number];
