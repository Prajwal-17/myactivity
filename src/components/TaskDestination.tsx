import { useDroppable } from '@dnd-kit/core';
import type { ReactNode } from 'react';
export function TaskDestination({
  id,
  projectId,
  enabled = true,
  className = '',
  children,
}: {
  id: string;
  projectId: string | null;
  enabled?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const { setNodeRef, isOver, active } = useDroppable({
    id: `destination:${id}`,
    disabled: !enabled,
    data: { kind: 'project', projectId },
  });
  return (
    <div
      ref={setNodeRef}
      className={`${className} task-destination rounded-[7px] [transition:background_150ms,_box-shadow_150ms] [&.drop-available]:shadow-[inset_0_0_0_1px_var(--border)] [&.drop-over]:bg-[var(--primary-soft)] [&.drop-over]:shadow-[inset_0_0_0_1px_var(--primary-text)] [&.drop-over_.nav-item]:text-[color:var(--primary-text)] ${isOver ? 'drop-over' : ''} ${active && enabled ? 'drop-available' : ''}`}
    >
      {children}
    </div>
  );
}
