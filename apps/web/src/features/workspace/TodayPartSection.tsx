import { useDroppable } from '@dnd-kit/core';
import type { DayPart } from '@myactivity/shared/domain';
import type { ReactNode } from 'react';
import { useStore } from '@/src/store';

export function TodayPartSection({
  children,
  date,
  part,
}: {
  children: ReactNode;
  date: string;
  part: DayPart | null;
}) {
  const enabled = useStore((state) => state.notesReady);
  const { active, isOver, setNodeRef } = useDroppable({
    id: 'planner-part:' + (part ?? 'any'),
    data: { kind: 'planner-part', part },
    disabled: !enabled,
  });
  const currentDay = useStore(
    (state) =>
      active?.data.current?.kind === 'task' &&
      state.tasks.some((task) => task.id === active.id && task.date === date),
  );
  return (
    <section
      ref={setNodeRef}
      className={
        isOver && currentDay ? 'rounded-md bg-primary-soft/50' : undefined
      }
    >
      {children}
    </section>
  );
}
