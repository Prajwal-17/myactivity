import { useEffect } from 'react';

export function useFlushAutosave(flush: () => Promise<unknown>) {
  useEffect(() => {
    const save = () => void flush();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') save();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', save);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', save);
      save();
    };
  }, [flush]);
}
