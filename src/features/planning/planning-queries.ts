import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useStore } from '@/src/store';
import { planningRead, planningWrite } from './planning-api';
import { enqueuePlanningWrite, usePlanningWrites } from './pending-writes';
import type {
  PlanningItem,
  PlanningMonth,
  PlanningReview,
  ReviewSnapshot,
  CuriosityItem,
} from './domain';

export type CalendarData = {
  items: PlanningItem[];
  focus?: PlanningMonth;
  earlierNotes?: { plan: string; review: string } | null;
  reviews: { periodType: string; periodStart: string; revision: number }[];
};
export type ReviewData = { reviews: PlanningReview[]; preview: ReviewSnapshot };
export function usePlanningQuery<T>(path: string, enabled = true) {
  const owner = useStore((s) => s.user?.id);
  return useQuery({
    queryKey: ['planning', owner, path],
    queryFn: ({ signal }) => planningRead<T>(path, signal),
    enabled: !!owner && enabled,
  });
}
export const useCuriosity = () =>
  usePlanningQuery<{ items: CuriosityItem[] }>('curiosity');

export function usePlanningMutations() {
  const owner = useStore((s) => s.user!.id),
    client = useQueryClient();
  const busy = usePlanningWrites((s) => s.busy);
  const write = useCallback(
    async <T>(
      key: string,
      path: string,
      body: Record<string, unknown>,
      method = 'POST',
    ): Promise<T> => {
      return enqueuePlanningWrite(owner, key, async () => {
        const result = await planningWrite<T>(path, body, method);
        if (useStore.getState().user?.id === owner)
          await client.invalidateQueries({ queryKey: ['planning', owner] });
        return result;
      });
    },
    [owner, client],
  );
  const mutateItem = useCallback(
    async (
      item: PlanningItem,
      path: string,
      body: Record<string, unknown>,
      optimistic: Partial<PlanningItem>,
      method = 'POST',
    ) => {
      // Cancel reads before changing a single item. Rollback touches only that ID,
      // preserving unrelated writes and stable saved review snapshots.
      return enqueuePlanningWrite(owner, item.id, async () => {
        const key = ['planning', owner];
        await client.cancelQueries({ queryKey: key });
        const previous = client
          .getQueriesData<CalendarData>({ queryKey: key })
          .flatMap(([queryKey, data]) =>
            data && Array.isArray(data.items)
              ? [{ queryKey, item: data.items.find((i) => i.id === item.id) }]
              : [],
          );
        client.setQueriesData<CalendarData>({ queryKey: key }, (data) =>
          data && Array.isArray(data.items)
            ? {
                ...data,
                items: data.items.map((i) =>
                  i.id === item.id ? { ...i, ...optimistic } : i,
                ),
              }
            : data,
        );
        try {
          const result = await planningWrite<{
            item?: PlanningItem;
            items?: PlanningItem[];
          }>(path, { ...body, expectedRevision: item.revision }, method);
          if (useStore.getState().user?.id !== owner) return result;
          client.setQueriesData<CalendarData>({ queryKey: key }, (data) => {
            if (!data || !Array.isArray(data.items)) return data;
            const saved = result.items ?? (result.item ? [result.item] : []);
            const successor = saved.find((i) => i.carriedFromId === item.id);
            return {
              ...data,
              items: data.items
                .map(
                  (i) =>
                    saved.find((s) => s.id === i.id) ??
                    (i.id === item.id && successor
                      ? {
                          ...item,
                          disposition: 'rescheduled' as const,
                          carriedToId: successor.id,
                          revision: item.revision + 1,
                        }
                      : i),
                )
                .concat(
                  saved.filter((s) => !data.items.some((i) => i.id === s.id)),
                ),
            };
          });
          await client.invalidateQueries({ queryKey: key });
          return result;
        } catch (error) {
          if (useStore.getState().user?.id === owner)
            for (const old of previous)
              if (old.item)
                client.setQueryData<CalendarData>(old.queryKey, (data) =>
                  data && Array.isArray(data.items)
                    ? {
                        ...data,
                        items: data.items.map((i) =>
                          i.id === item.id ? old.item! : i,
                        ),
                      }
                    : data,
                );
          throw error;
        }
      });
    },
    [owner, client],
  );
  return { write, mutateItem, busy };
}
