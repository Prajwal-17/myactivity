import { useBlocker } from '@tanstack/react-router';
import { useRef, useState } from 'react';

export function useDraftGuard(
  dirty: boolean,
  saving: boolean,
  onClose: () => void,
) {
  const [confirmClose, setConfirmClose] = useState(false);
  const allowNavigation = useRef(false);
  const shouldBlock = () => !allowNavigation.current && (dirty || saving);
  const blocker = useBlocker({
    shouldBlockFn: shouldBlock,
    enableBeforeUnload: shouldBlock,
    withResolver: true,
  });
  const finish = () => {
    allowNavigation.current = true;
    onClose();
  };
  return {
    finish,
    close: () => {
      if (saving) return;
      if (dirty) setConfirmClose(true);
      else finish();
    },
    open: confirmClose || blocker.status === 'blocked',
    cancel: () => {
      setConfirmClose(false);
      blocker.reset?.();
    },
    discard: () => {
      if (saving) return;
      if (blocker.status === 'blocked') blocker.proceed?.();
      else finish();
    },
  };
}
