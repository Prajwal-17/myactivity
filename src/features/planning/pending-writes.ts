import { create } from 'zustand';

type PendingState = {
  owner: string | null;
  generation: number;
  count: number;
  busy: Record<string, number>;
};
export const usePlanningWrites = create<PendingState>(() => ({
  owner: null,
  generation: 0,
  count: 0,
  busy: {},
}));
const queues = new Map<string, Promise<unknown>>();
export function resetPlanningWrites(owner: string | null) {
  queues.clear();
  usePlanningWrites.setState((s) => ({
    owner,
    generation: s.generation + 1,
    count: 0,
    busy: {},
  }));
}
export function enqueuePlanningWrite<T>(
  owner: string,
  key: string,
  action: () => Promise<T>,
): Promise<T> {
  const state = usePlanningWrites.getState();
  if (state.owner !== owner) resetPlanningWrites(owner);
  const generation = usePlanningWrites.getState().generation;
  usePlanningWrites.setState((s) => ({
    count: s.count + 1,
    busy: { ...s.busy, [key]: (s.busy[key] ?? 0) + 1 },
  }));
  const previous = queues.get(key) ?? Promise.resolve();
  const promise = previous
    .catch(() => {})
    .then(() => {
      if (usePlanningWrites.getState().generation !== generation)
        throw new Error('Account changed.');
      return action();
    })
    .finally(() => {
      if (usePlanningWrites.getState().generation !== generation) return;
      usePlanningWrites.setState((s) => ({
        count: Math.max(0, s.count - 1),
        busy: { ...s.busy, [key]: Math.max(0, (s.busy[key] ?? 1) - 1) },
      }));
      if (queues.get(key) === promise) queues.delete(key);
    });
  queues.set(key, promise);
  return promise;
}
