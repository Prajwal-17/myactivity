import { useCallback, useLayoutEffect, useRef, useState } from 'react';

type Selection = {
  ids: ReadonlySet<string>;
  anchor?: string;
};

const emptyIds = new Set<string>();

export function useTaskSelection(listKey: string, visibleIds: string[]) {
  const [view, setView] = useState(listKey);
  const [selection, setSelection] = useState<Selection | null>(null);
  const visibleOrder = useRef(visibleIds);
  useLayoutEffect(() => {
    visibleOrder.current = visibleIds;
  }, [visibleIds]);

  if (view !== listKey) {
    setView(listKey);
    setSelection(null);
  } else if (selection) {
    const visible = new Set(visibleIds);
    const ids = new Set([...selection.ids].filter((id) => visible.has(id)));
    const anchor =
      selection.anchor && visible.has(selection.anchor)
        ? selection.anchor
        : undefined;
    if (ids.size !== selection.ids.size || anchor !== selection.anchor)
      setSelection({ ids, anchor });
  }

  const clear = useCallback(() => setSelection(null), []);

  const toggle = useCallback((id: string, extend = false) => {
    const visibleIds = visibleOrder.current;
    setSelection((current) => {
      const ids = new Set(current?.ids);
      const anchor = current?.anchor;
      const from = anchor ? visibleIds.indexOf(anchor) : -1;
      const to = visibleIds.indexOf(id);
      if (to < 0) return current;
      if (extend && from >= 0) {
        for (const item of visibleIds.slice(
          Math.min(from, to),
          Math.max(from, to) + 1,
        ))
          ids.add(item);
        return { ids, anchor };
      }
      if (ids.has(id)) ids.delete(id);
      else ids.add(id);
      return { ids, anchor: id };
    });
  }, []);

  return {
    active: view === listKey && selection !== null,
    ids: (view === listKey && selection?.ids) || emptyIds,
    start: () => setSelection({ ids: emptyIds }),
    toggle,
    selectAll: () =>
      setSelection({ ids: new Set(visibleIds), anchor: visibleIds[0] }),
    clear,
  };
}
