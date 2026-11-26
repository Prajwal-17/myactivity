import { useEffect } from 'react';
import { useWorkspaceNavigation } from './navigation';
import { useWorkspaceSession } from './WorkspaceSession';
import { useRouter, useRouterState } from '@tanstack/react-router';
import {
  calendarUrl,
  stepCalendarDate,
  type CalendarView,
} from '@/src/features/calendar/view-state';
import { quickCreateFor } from '@/src/features/calendar/calendar-ui';
import type { NewTaskPrefill } from '@/src/features/calendar/TimeGridView';
import { dayKey as todayKey } from '@myactivity/shared/domain/dates';

export function useWorkspaceShortcuts({
  mode,
  mobile,
  dragging,
  setInlineAdd,
  setCreating,
  setShortcuts,
  setTasksPanelOpen,
}: {
  mode: string;
  mobile: boolean;
  dragging: boolean;
  setInlineAdd: (open: boolean) => void;
  setCreating: (open: boolean | NewTaskPrefill) => void;
  setShortcuts: (open: boolean) => void;
  setTasksPanelOpen: React.Dispatch<React.SetStateAction<boolean>>;
}) {
  const { view } = useWorkspaceNavigation();
  const router = useRouter();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const {
    setSidebarCollapsed,
    selectedDate,
    setSelectedDate,
    setHideCompleted,
    calendarView,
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
        !event.altKey && !event.shiftKey && !event.metaKey && !event.ctrlKey;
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
        !event.repeat &&
        event.code === 'KeyT' &&
        event.altKey &&
        !event.shiftKey &&
        !event.metaKey &&
        !event.ctrlKey &&
        pathname === '/calendar'
      ) {
        event.preventDefault();
        setTasksPanelOpen((open) => !open);
        return;
      }

      // Calendar view keys (plans/03 §10): D/W/M/A switch, T returns to
      // today, J/K and ←/→ step periods, C quick-creates on the grid.
      // Keyboard actions never animate.
      if (noModifiers && pathname === '/calendar' && !event.repeat) {
        const views: Record<string, CalendarView> = {
          KeyD: 'day',
          KeyW: 'week',
          KeyM: 'month',
          KeyA: 'agenda',
        };
        if (views[event.code]) {
          event.preventDefault();
          void router.navigate({
            href: calendarUrl(views[event.code], selectedDate),
          });
          return;
        }
        if (event.code === 'KeyT') {
          event.preventDefault();
          setSelectedDate(todayKey());
          return;
        }
        if (
          event.code === 'KeyC' &&
          (calendarView === 'day' || calendarView === 'week')
        ) {
          event.preventDefault();
          quickCreateFor(selectedDate);
          return;
        }
        if (
          event.code === 'KeyJ' ||
          event.code === 'KeyK' ||
          event.key === 'ArrowLeft' ||
          event.key === 'ArrowRight'
        ) {
          event.preventDefault();
          const direction =
            event.code === 'KeyJ' || event.key === 'ArrowRight' ? 1 : -1;
          setSelectedDate(
            stepCalendarDate(calendarView, selectedDate, direction),
          );
          return;
        }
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
    view,
    pathname,
    router,
    calendarView,
    selectedDate,
    setInlineAdd,
    setCreating,
    setShortcuts,
    setTasksPanelOpen,
    setSidebarCollapsed,
    setSelectedDate,
    setHideCompleted,
  ]);
}
