import { useEffect, useEffectEvent } from 'react';
import { useWorkspaceSession } from './WorkspaceSession';

export function useWorkspaceShortcuts({
  mode,
  mobile,
  dragging,
  addTask,
  onDelete,
  onTaskSelectionKey,
  openShortcuts,
}: {
  mode: string;
  mobile: boolean;
  dragging: boolean;
  addTask: () => void;
  onDelete: (focused: HTMLElement, permanent: boolean) => boolean;
  onTaskSelectionKey: (event: KeyboardEvent) => boolean;
  openShortcuts: () => void;
}) {
  const { setSidebarCollapsed, setHideCompleted } = useWorkspaceSession();
  const deleteSelection = useEffectEvent(onDelete);
  const handleTaskSelectionKey = useEffectEvent(onTaskSelectionKey);
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing) return;

      if (
        event.target instanceof HTMLElement &&
        (event.target.matches('input:not([type=checkbox]),textarea,select') ||
          event.target.isContentEditable)
      )
        return;
      if (
        document.querySelector('[role=dialog], [role=alertdialog], [role=menu]')
      )
        return;

      if (dragging) return;
      if (handleTaskSelectionKey(event)) {
        event.preventDefault();
        return;
      }

      const noModifiers =
        !event.altKey && !event.shiftKey && !event.metaKey && !event.ctrlKey;
      const taskButton =
        event.target instanceof HTMLElement
          ? event.target.closest<HTMLButtonElement>('[data-task-main]')
          : null;

      if (
        !event.altKey &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.repeat &&
        event.key === 'Delete' &&
        event.target instanceof HTMLElement &&
        event.target.closest(
          '[data-task-id], [data-subtask-id], [data-task-editor], [data-task-delete-trigger], [data-trash-task]',
        ) &&
        deleteSelection(event.target, event.shiftKey)
      ) {
        event.preventDefault();
        return;
      }

      if (
        !mobile &&
        !event.repeat &&
        event.code === 'KeyB' &&
        event.ctrlKey &&
        !event.altKey &&
        !event.metaKey &&
        !event.shiftKey
      ) {
        event.preventDefault();
        setSidebarCollapsed((collapsed) => !collapsed);
        return;
      }

      if (
        !event.repeat &&
        event.code === 'KeyN' &&
        event.altKey &&
        !event.shiftKey &&
        !event.metaKey &&
        !event.ctrlKey
      ) {
        event.preventDefault();
        addTask();
        return;
      }

      if (noModifiers && !event.repeat && event.code === 'KeyH') {
        event.preventDefault();
        setHideCompleted((hidden) => !hidden);
        return;
      }

      if (
        !event.repeat &&
        !event.metaKey &&
        !event.ctrlKey &&
        ((event.key === '?' && !event.altKey) ||
          (event.code === 'Slash' && event.altKey && !event.shiftKey))
      ) {
        event.preventDefault();
        openShortcuts();
        return;
      }

      if (
        noModifiers &&
        taskButton &&
        (event.key === 'ArrowUp' || event.key === 'ArrowDown')
      ) {
        const taskButtons = Array.from(
          document.querySelectorAll<HTMLButtonElement>('[data-task-main]'),
        ).filter((button) => button.getClientRects().length > 0);
        const currentIndex = taskButtons.indexOf(taskButton);
        const nextIndex = currentIndex + (event.key === 'ArrowDown' ? 1 : -1);
        const next = taskButtons[nextIndex];
        if (!next) return;
        event.preventDefault();
        next.focus();
        return;
      }
    }
    if (mode === 'account') window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [
    mode,
    mobile,
    dragging,
    addTask,
    openShortcuts,
    setSidebarCollapsed,
    setHideCompleted,
  ]);
}
