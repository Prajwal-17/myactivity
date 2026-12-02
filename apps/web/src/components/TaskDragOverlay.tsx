import { useCallback } from 'react';
import {
  defaultDropAnimationSideEffects,
  DragOverlay,
  useDndContext,
  type DropAnimation,
} from '@dnd-kit/core';

const settleTask: DropAnimation = {
  duration: 180,
  easing: 'cubic-bezier(0.22, 0.68, 0, 1)',
  sideEffects: defaultDropAnimationSideEffects({
    styles: { active: { opacity: '0' } },
    className: { dragOverlay: 'task-drag-settling' },
  }),
};

const liveRowAttributes = [
  'id',
  'name',
  'form',
  'required',
  'data-task-id',
  'data-subtask-id',
  'data-task-main',
  'data-subtask-main',
  'data-drag-source',
  'data-drop-nest',
];
const liveRowSelector = liveRowAttributes.map((name) => `[${name}]`).join(',');

function LiftedRow({
  source,
  keyboard,
}: {
  source: HTMLElement;
  keyboard: boolean;
}) {
  const mountSnapshot = useCallback(
    (surface: HTMLDivElement | null) => {
      if (!surface || surface.firstChild) return;
      // Keep the measured row layout and its visible children while the overlay moves.
      const copy = source.cloneNode(true) as HTMLElement;
      for (const element of [copy, ...copy.querySelectorAll(liveRowSelector)]) {
        for (const name of liveRowAttributes) element.removeAttribute(name);
      }
      copy.style.removeProperty('transform');
      copy.style.removeProperty('transition');
      copy
        .querySelectorAll('.task-insertion-marker')
        .forEach((line) => line.remove());
      if (source.classList.contains('composer-subtask-row'))
        surface.classList.add('task-composer');
      surface.append(copy);
    },
    [source],
  );

  return (
    <div
      ref={mountSnapshot}
      aria-hidden="true"
      inert
      className="task-drag-surface"
      data-keyboard={keyboard || undefined}
    />
  );
}

export function TaskDragOverlay() {
  const { activeNode, activatorEvent } = useDndContext();
  const reduceMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;
  const keyboard = activatorEvent instanceof KeyboardEvent;

  return (
    <DragOverlay
      className="task-drag-overlay"
      transition={
        keyboard && !reduceMotion ? 'transform 140ms ease-out' : 'none'
      }
      dropAnimation={reduceMotion ? null : settleTask}
    >
      {activeNode && <LiftedRow source={activeNode} keyboard={keyboard} />}
    </DragOverlay>
  );
}
