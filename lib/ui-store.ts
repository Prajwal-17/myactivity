import { create } from 'zustand';
import { monday } from './tasks';
type UI = {
  week: string;
  selected: string | null;
  setWeek: (week: string) => void;
  select: (id: string | null) => void;
};
export const useUI = create<UI>((set) => ({
  week: monday(),
  selected: null,
  setWeek: (week) => set({ week, selected: null }),
  select: (selected) => set({ selected }),
}));
