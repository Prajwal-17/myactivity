import { useEffect } from 'react';
import { AppState } from 'react-native';
import { nativeGoogleBusy } from './session/native-google';

export function useAuthEvents(
  restore: () => Promise<void>,
  onDispose: () => void,
) {
  useEffect(() => {
    let checking = true;
    let checkedAt = Date.now();
    void restore().finally(() => {
      checking = false;
      checkedAt = Date.now();
    });
    const subscription = AppState.addEventListener('change', (state) => {
      if (
        state !== 'active' ||
        checking ||
        nativeGoogleBusy() ||
        Date.now() - checkedAt < 5 * 60_000
      )
        return;
      checking = true;
      void restore().finally(() => {
        checking = false;
        checkedAt = Date.now();
      });
    });
    return () => {
      subscription.remove();
      onDispose();
    };
  }, [restore, onDispose]);
}
