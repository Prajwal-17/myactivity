/** Only existing subtasks may nest; parent tasks always reorder. */
export function taskDropPlacement(
  point: { x: number; y: number } | null,
  rect: { top: number; left: number; width: number; height: number },
  allowNesting = false,
): 'before' | 'after' | 'inside' {
  const y = point?.y ?? rect.top + rect.height / 2;
  const edge = Math.min(12, rect.height / 4);
  if (y < rect.top + edge) return 'before';
  if (y > rect.top + rect.height - edge) return 'after';
  if (
    allowNesting &&
    point &&
    point.x >= rect.left + Math.min(48, rect.width * 0.25)
  )
    return 'inside';
  return y < rect.top + rect.height / 2 ? 'before' : 'after';
}
