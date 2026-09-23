import { create } from 'zustand';
type UI = {
  view: string;
  calendarDate: string | null;
  selected: string | null;
  selection: string[];
  drawer: boolean;
  set: (patch: Partial<Omit<UI, 'set'>>) => void;
};
export const useUI = create<UI>((set) => ({
  view: 'inbox',
  calendarDate: null,
  selected: null,
  selection: [],
  drawer: false,
  set,
}));
export function openTask(id: string) {
  const url = new URL(location.href);
  url.searchParams.set('task', id);
  if (!useUI.getState().selected)
    history.pushState({ todoTask: true, todoTaskDepth: 0 }, '', url);
  else history.replaceState({ ...history.state, todoTask: true }, '', url);
  useUI.getState().set({ selected: id });
}
export function closeTask() {
  if (history.state?.todoTask)
    history.go(-((history.state.todoTaskDepth ?? 0) + 1));
  else {
    const url = new URL(location.href);
    url.searchParams.delete('task');
    history.replaceState(null, '', url);
    useUI.getState().set({ selected: null });
  }
}

export function restoreTaskFocus(id: string | null) {
  if (!id) return;
  requestAnimationFrame(() =>
    document
      .querySelector<HTMLElement>(`[data-task-id="${CSS.escape(id)}"]`)
      ?.focus({ preventScroll: true }),
  );
}
