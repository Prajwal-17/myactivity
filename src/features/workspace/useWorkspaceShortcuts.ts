import { useEffect } from 'react';
import { shiftDay } from '@/src/lib/dates';
import { useWorkspaceNavigation } from './navigation';
import { useWorkspaceSession } from './WorkspaceSession';

export function useWorkspaceShortcuts({
  mode,
  mobile,
  dragging,
  setInlineAdd,
  setCreating,
  setShortcuts,
}: {
  mode: string;
  mobile: boolean;
  dragging: boolean;
  setInlineAdd: (open: boolean) => void;
  setCreating: (open: boolean) => void;
  setShortcuts: (open: boolean) => void;
}) {
  const { view } = useWorkspaceNavigation();
  const {
    setSidebarCollapsed,
    selectedDate,
    setSelectedDate,
    setHideCompleted,
  } = useWorkspaceSession();
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.defaultPrevented) return;

      if (
        event.target instanceof HTMLElement &&
        (event.target.matches('input,textarea,select') ||
          event.target.isContentEditable)
      )
        return;
      if (
        document.querySelector('[role=dialog], [role=alertdialog], [role=menu]')
      )
        return;

      if (dragging) return;

      const noModifiers =
        !event.altKey &&
        !event.shiftKey &&
        !event.metaKey &&
        !event.ctrlKey;
      const taskButton =
        event.target instanceof HTMLElement
          ? event.target.closest<HTMLButtonElement>('[data-task-main]')
          : null;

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
        setInlineAdd(false);
        setCreating(true);
        return;
      }

      if (noModifiers && !event.repeat && event.code === 'KeyH') {
        event.preventDefault();
        setHideCompleted((hidden) => !hidden);
        return;
      }

      if (
        !event.repeat &&
        event.code === 'Slash' &&
        event.altKey &&
        !event.shiftKey &&
        !event.metaKey &&
        !event.ctrlKey
      ) {
        event.preventDefault();
        setShortcuts(true);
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

      if (
        noModifiers &&
        view === 'upcoming' &&
        (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
      ) {
        event.preventDefault();
        const focusedDate = taskButton?.closest<HTMLElement>('[data-date]')
          ?.dataset.date;
        const nextDate = shiftDay(
          focusedDate ?? selectedDate,
          event.key === 'ArrowRight' ? 1 : -1,
        );
        setSelectedDate(nextDate);
        const returnToTaskList = Boolean(taskButton);
        window.requestAnimationFrame(() => {
          const nextTask = document.querySelector<HTMLButtonElement>(
            `[data-date="${nextDate}"] [data-task-main]`,
          );
          const nextDateTab = document.querySelector<HTMLButtonElement>(
            `[data-week-date="${nextDate}"]`,
          );
          (returnToTaskList ? nextTask ?? nextDateTab : nextDateTab)?.focus();
        });
      }
    }
    if (mode === 'account') window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [
    mode,
    mobile,
    dragging,
    view,
    selectedDate,
    setInlineAdd,
    setCreating,
    setShortcuts,
    setSidebarCollapsed,
    setSelectedDate,
    setHideCompleted,
  ]);
}
