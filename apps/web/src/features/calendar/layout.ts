/** Overlap packing for the Day time grid (plans/03 §2.2, pure + unit-tested):
 *  sort by start, cluster overlapping blocks, hand out lanes greedily inside
 *  a cluster, and give every lane in a cluster an equal share (GCal style).
 *  Back-to-back blocks that merely touch are not one cluster. Same-day
 *  layout only — the schema has no multi-day spans. */

export type Positioned<T> = T & { column: number; columns: number };

type Spanned = { id: string; start: number; end: number };

export function packOverlaps<T extends Spanned>(blocks: T[]): Positioned<T>[] {
  const sorted = [...blocks].sort(
    (a, b) => a.start - b.start || a.id.localeCompare(b.id),
  );
  const result: Positioned<T>[] = [];
  let cluster: Array<{ block: T; column: number }> = [];
  let laneEnds: number[] = [];
  let clusterEnd = Number.NEGATIVE_INFINITY;
  const flush = () => {
    if (!cluster.length) return;
    const columns = laneEnds.length;
    for (const { block, column } of cluster)
      result.push({ ...block, column, columns });
    cluster = [];
    laneEnds = [];
    clusterEnd = Number.NEGATIVE_INFINITY;
  };
  for (const block of sorted) {
    if (cluster.length && block.start >= clusterEnd) flush();
    let column = laneEnds.findIndex((end) => end <= block.start);
    if (column < 0) {
      column = laneEnds.length;
      laneEnds.push(block.end);
    } else {
      laneEnds[column] = Math.max(laneEnds[column], block.end);
    }
    clusterEnd = Math.max(clusterEnd, block.end);
    cluster.push({ block, column });
  }
  flush();
  return result;
}
