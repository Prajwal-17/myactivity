export function completionTimestamp(
  markDone: boolean,
  wasDone: boolean,
  previousTimestamp: number | null,
) {
  if (!markDone) return null;
  return Date.now();
}
