import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useConfirm } from '@/providers/ConfirmDialogProvider';

type CloseEditor = (afterClose?: () => void) => void;
type ComposerContext = {
  activeId: string | null;
  open: (id: string) => void;
  close: () => void;
  dismiss: (id: string) => void;
  register: (id: string, close: CloseEditor) => () => void;
  hasSubtaskDraft: () => boolean;
  setSubtaskDirty: (id: string, dirty: boolean) => void;
};

const Context = createContext<ComposerContext | null>(null);

/** Keep one inline editor open and flush it before opening another task. */
export function TaskComposerProvider({ children }: { children: ReactNode }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const editor = useRef<{ id: string; close: CloseEditor } | null>(null);
  const subtaskDrafts = useRef(new Set<string>());
  const confirm = useConfirm();
  const open = useCallback(
    (id: string) => {
      if (editor.current?.id === id) return;
      const openTask = () => {
        if (editor.current) editor.current.close(() => setActiveId(id));
        else setActiveId(id);
      };
      if (subtaskDrafts.current.size) {
        confirm({
          title: 'Discard subtask draft?',
          message: 'The unfinished subtask will be lost.',
          icon: 'discard',
          cancelLabel: 'Keep editing',
          confirmLabel: 'Discard',
          onConfirm: openTask,
        });
      } else openTask();
    },
    [confirm],
  );
  const setSubtaskDirty = useCallback((id: string, dirty: boolean) => {
    if (dirty) subtaskDrafts.current.add(id);
    else subtaskDrafts.current.delete(id);
  }, []);
  const hasSubtaskDraft = useCallback(() => subtaskDrafts.current.size > 0, []);
  const dismiss = useCallback((id: string) => {
    setActiveId((current) => (current === id ? null : current));
  }, []);
  const close = useCallback(() => editor.current?.close(), []);
  const register = useCallback((id: string, close: CloseEditor) => {
    editor.current = { id, close };
    return () => {
      if (editor.current?.id === id) editor.current = null;
      setActiveId((current) => (current === id ? null : current));
    };
  }, []);
  return (
    <Context.Provider
      value={{
        activeId,
        open,
        close,
        dismiss,
        register,
        setSubtaskDirty,
        hasSubtaskDraft,
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useTaskComposer() {
  return useContext(Context);
}
