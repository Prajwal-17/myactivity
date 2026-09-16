'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { haptic } from '@/lib/haptics';

type Selection = ReturnType<typeof useTaskSelection>;
export const TaskSelectionContext = createContext<Selection | null>(null);
export const useSelection = () => useContext(TaskSelectionContext);
export function useTaskSelection(
  order: string[],
  scope: string,
  remove: (ids: string[]) => void,
  undo: () => Promise<boolean>,
  enabled = true,
) {
  const [ids, setIds] = useState<string[]>([]),
    [mode, setMode] = useState(false),
    [armed, setArmed] = useState(false),
    [previousScope, setPreviousScope] = useState(scope),
    [previousEnabled, setPreviousEnabled] = useState(enabled);
  if (scope !== previousScope || enabled !== previousEnabled) {
    setPreviousEnabled(enabled);
    setPreviousScope(scope);
    setIds([]);
    setMode(false);
    setArmed(false);
  }
  const anchor = useRef<string | null>(null),
    deadline = useRef(0),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    busy = useRef(false);
  const reset = () => {
    deadline.current = 0;
    setArmed(false);
    clearTimeout(timer.current);
  };
  const clear = () => {
    setIds([]);
    setMode(false);
    anchor.current = null;
    reset();
  };
  useEffect(() => {
    anchor.current = null;
    deadline.current = 0;
    clearTimeout(timer.current);
  }, [scope]);
  useEffect(() => {
    deadline.current = 0;
    clearTimeout(timer.current);
    return () => clearTimeout(timer.current);
  }, [ids]);
  function choose(
    id: string,
    modifiers: {
      shiftKey?: boolean;
      ctrlKey?: boolean;
      metaKey?: boolean;
    } = {},
  ) {
    if (!enabled) return;
    if (
      modifiers.shiftKey &&
      anchor.current &&
      order.includes(anchor.current)
    ) {
      const from = order.indexOf(anchor.current),
        to = order.indexOf(id);
      const range = order.slice(Math.min(from, to), Math.max(from, to) + 1);
      setIds(
        modifiers.ctrlKey || modifiers.metaKey
          ? [...new Set([...ids, ...range])]
          : range,
      );
    } else {
      anchor.current = id;
      setIds((current) =>
        current.includes(id)
          ? current.filter((x) => x !== id)
          : [...current, id],
      );
    }
    reset();
  }
  async function undoAction() {
    if (busy.current) return;
    busy.current = true;
    reset();
    try {
      if (await undo()) {
        toast.dismiss('task-selection-delete');
        clear();
        haptic();
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Could not undo this action.',
      );
    } finally {
      busy.current = false;
    }
  }
  function deletePress() {
    const selected = ids.filter((id) => order.includes(id));
    if (!selected.length) return;
    if (Date.now() < deadline.current) {
      remove(selected);
      clear();
      haptic();
      toast('Selection deleted', {
        id: 'task-selection-delete',
        action: { label: 'Undo', onClick: () => void undoAction() },
      });
    } else {
      deadline.current = Date.now() + 2500;
      setArmed(true);
      haptic();
      clearTimeout(timer.current);
      timer.current = setTimeout(reset, 2500);
    }
  }
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (!enabled) return;
      const target = event.target instanceof Element ? event.target : null;
      const input = target?.closest(
        'input, textarea, [contenteditable="true"], [role="textbox"]',
      );
      const emptyComposer =
        input instanceof HTMLTextAreaElement &&
        input.hasAttribute('data-task-composer') &&
        !input.value;
      if (
        (input && !emptyComposer) ||
        target?.closest('[data-slot="popover-content"]')
      )
        return;
      const dialogs = document.querySelectorAll('[role="dialog"]');
      if (
        dialogs.length > (scope.startsWith('editor:') ? 1 : 0) ||
        document.querySelector('[data-dragging="true"]')
      )
        return;
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === 'z' &&
        !event.shiftKey &&
        !event.altKey
      ) {
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) void undoAction();
        return;
      }
      // Native Delete/Backspace must remain untouched inside a composer, including an empty one.
      if (input) return;
      if (event.key === 'Escape' && (ids.length || mode)) {
        event.preventDefault();
        event.stopPropagation();
        clear();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
        event.preventDefault();
        setIds(order);
        reset();
        return;
      }
      if (
        event.key === 'Delete' &&
        ids.length &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !event.shiftKey
      ) {
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) deletePress();
      } else if (!['Shift', 'Control', 'Meta'].includes(event.key)) reset();
    };
    window.addEventListener('keydown', key, true);
    const cancel = () => reset();
    window.addEventListener('blur', cancel);
    const pointer = (event: PointerEvent) => {
      if (
        !(event.target instanceof Element) ||
        !event.target.closest('[data-delete-selection]')
      )
        reset();
    };
    window.addEventListener('pointerdown', pointer);
    return () => {
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('blur', cancel);
      window.removeEventListener('pointerdown', pointer);
    };
  });
  return {
    enabled,
    ids: enabled ? ids.filter((id) => order.includes(id)) : [],
    mode,
    armed,
    choose,
    clear,
    undoAction,
    deletePress,
    start: () => {
      if (enabled) setMode(true);
    },
    setIds,
  };
}
export function SelectionToolbar({ inline = false }: { inline?: boolean }) {
  const selection = useSelection();
  if (!selection?.enabled || (!selection.ids.length && !selection.mode))
    return null;
  return (
    <div
      className={
        (inline
          ? 'mx-4 mb-3 shrink-0 '
          : 'fixed inset-x-3 bottom-[max(16px,env(safe-area-inset-bottom))] z-[80] mx-auto w-fit max-w-[calc(100%-24px)] ') +
        'flex flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-md bg-[#29292c] px-3 py-2 text-xs text-foreground shadow-xl'
      }
      aria-label="Selected tasks"
    >
      <span aria-live="polite">
        {selection.armed
          ? 'Press Delete again to delete'
          : selection.ids.length
            ? `${selection.ids.length} selected`
            : 'Tap tasks to select'}
      </span>
      {!!selection.ids.length && (
        <button
          className="min-h-7 text-muted-foreground hover:text-foreground"
          data-delete-selection
          onClick={selection.deletePress}
        >
          {selection.armed ? 'Confirm delete' : 'Delete'}
        </button>
      )}
      <button
        className="min-h-7 text-muted-foreground hover:text-foreground"
        onClick={() => void selection.undoAction()}
      >
        Undo
      </button>
      <button
        className="min-h-7 text-muted-foreground hover:text-foreground"
        onClick={selection.clear}
      >
        Done
      </button>
    </div>
  );
}
