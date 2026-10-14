import { Button } from '@/src/components/ui/button';
import { cn } from '@/src/lib/utils';
import { useDroppable } from '@dnd-kit/core';
import type { ComponentProps } from 'react';

export function WeekDayTab({
  date,
  droppable,
  onButtonRef,
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, 'ref'> & {
  date: string;
  droppable: boolean;
  onButtonRef: (element: HTMLButtonElement | null) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `week-day:${date}`,
    data: { kind: 'date', date },
    disabled: !droppable,
  });

  return (
    <Button
      {...props}
      ref={(element) => {
        setNodeRef(element);
        onButtonRef(element);
      }}
      data-drop-active={isOver || undefined}
      className={cn(
        className,
        isOver &&
          'bg-primary-soft text-primary-text outline-2 outline-solid outline-offset-2 outline-ring hover:bg-primary-soft hover:text-primary-text dark:hover:bg-primary-soft',
      )}
    />
  );
}
