import {
  createContext,
  useCallback,
  useContext,
  useState,
  type Dispatch,
  type SetStateAction,
  type ReactNode,
} from 'react';
import { useRoute } from 'expo-router';

type Selection = { route: string; ids: ReadonlySet<string> } | null;
const empty: ReadonlySet<string> = new Set();
const Context = createContext<{
  selection: Selection;
  setSelection: Dispatch<SetStateAction<Selection>>;
} | null>(null);

export function TaskSelectionProvider({ children }: { children: ReactNode }) {
  const [selection, setSelection] = useState<Selection>(null);
  return (
    <Context.Provider value={{ selection, setSelection }}>
      {children}
    </Context.Provider>
  );
}

function useSelectionContext() {
  const state = useContext(Context);
  if (!state) throw new Error('Task selection requires a workspace.');
  return state;
}

export function useSelectionActive() {
  return useSelectionContext().selection !== null;
}

export function useTaskSelection() {
  const { key } = useRoute();
  const { selection, setSelection } = useSelectionContext();
  const active = selection?.route === key;
  const clear = useCallback(
    () => setSelection((current) => (current?.route === key ? null : current)),
    [key, setSelection],
  );
  function select(ids: Iterable<string>) {
    setSelection({ route: key, ids: new Set(ids) });
  }
  function toggle(id: string) {
    setSelection((current) => {
      const ids = new Set(current?.route === key ? current.ids : []);
      if (ids.has(id)) ids.delete(id);
      else ids.add(id);
      return ids.size ? { route: key, ids } : null;
    });
  }
  return { active, ids: active ? selection.ids : empty, clear, select, toggle };
}
