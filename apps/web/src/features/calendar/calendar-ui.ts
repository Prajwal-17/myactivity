import { create } from 'zustand';

/** UI-only calendar state shared between the grid, the toolbar shortcuts and
 *  the workspace shell (plans/03 §10). Nothing here persists: selections die
 *  with the view, and every write still goes through workspace.commit. */

export type GridSelection =
  | { kind: 'block'; id: string }
  | { kind: 'slot'; date: string; minutes: number }
  | null;

export type QuickCreateRequest = {
  date: string;
  start: number;
  end: number;
  /** Keyboard-opened popovers get no entrance animation (plans/03 §7). */
  keyboard?: boolean;
};

type CalendarUIState = {
  selection: GridSelection;
  quickCreate: QuickCreateRequest | null;
  select: (selection: GridSelection) => void;
  openQuickCreate: (request: QuickCreateRequest) => void;
  closeQuickCreate: () => void;
};

export const useCalendarUI = create<CalendarUIState>((set) => ({
  selection: null,
  quickCreate: null,
  select: (selection) => set({ selection }),
  openQuickCreate: (quickCreate) => set({ quickCreate }),
  closeQuickCreate: () => set({ quickCreate: null }),
}));

/** `C` / the sidebar pill create at the selected slot, else 8 AM (plans/03
 *  §10). Uses the calendar's selected date so it works before the grid
 *  mounts too. */
export function quickCreateFor(date: string) {
  const state = useCalendarUI.getState();
  const minutes =
    state.selection?.kind === 'slot' && state.selection.date === date
      ? state.selection.minutes
      : 8 * 60;
  state.openQuickCreate({
    date,
    start: minutes,
    end: minutes + 30,
    keyboard: true,
  });
}
