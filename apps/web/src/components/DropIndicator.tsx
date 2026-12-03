type DropEdge = 'before' | 'after';

export function DropIndicator({
  edge,
  nested = false,
}: {
  edge: DropEdge;
  nested?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className="task-insertion-marker"
      data-edge={edge}
      data-nested={nested || undefined}
    />
  );
}
