import { useDroppable } from '@dnd-kit/core';
import { useId, type ReactNode } from 'react';

export function TaskDayGroup({
  label,
  date,
  droppable,
  children,
}: {
  label: string;
  date?: string;
  droppable: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const { setNodeRef, isOver } = useDroppable({
    id: date ? `day-group:${date}` : id,
    data: { kind: 'date', date },
    disabled: !droppable || !date,
  });
  return (
    <section
      ref={setNodeRef}
      data-date={date}
      aria-labelledby={id}
      className={`min-w-0 rounded-lg transition-colors duration-feedback ${isOver ? 'bg-primary-soft/55' : ''}`}
    >
      <h2
        id={id}
        className="mb-1 border-b border-border/65 px-2.5 pb-1.5 text-sm font-semibold leading-5"
      >
        {label}
      </h2>
      {children}
    </section>
  );
}
