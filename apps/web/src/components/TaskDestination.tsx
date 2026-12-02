import { useDroppable } from '@dnd-kit/core';
import type { ReactNode } from 'react';
export function TaskDestination({
  id,
  projectId,
  date,
  enabled = true,
  className = '',
  children,
}: {
  id: string;
  projectId: string | null;
  date?: string;
  enabled?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `destination:${id}`,
    disabled: !enabled,
    data: { kind: 'project', projectId, date },
  });
  return (
    <div
      ref={setNodeRef}
      data-drop-over={isOver || undefined}
      className={`task-drop-destination ${className}`}
    >
      {children}
    </div>
  );
}
