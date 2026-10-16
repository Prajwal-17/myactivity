import {
  useEffect,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from 'react';
import { AppState, Platform } from 'react-native';
import * as Linking from 'expo-linking';
import {
  completeNativeAuthURL,
  nativeAuthBusy,
} from '@/features/auth/session/native-auth';
import type { AuthState } from './auth-context';

export function useAuthEvents(
  restore: () => Promise<void>,
  callbackError: RefObject<string | null>,
  set: Dispatch<SetStateAction<AuthState>>,
  onDispose: () => void,
) {
  useEffect(() => {
    let mounted = true;
    let initializing = true;
    async function acceptURL(url: string) {
      try {
        const accepted = await completeNativeAuthURL(url);
        if (!mounted) return true;
        if (accepted) {
          callbackError.current = null;
          await restore();
        }
        return accepted;
      } catch (error) {
        if (!mounted) return true;
        callbackError.current =
          error instanceof Error
            ? error.message
            : 'Google sign-in could not finish.';
        await restore();
        return true;
      }
    }
    const links =
      Platform.OS !== 'web'
        ? Linking.addEventListener('url', ({ url }) => {
            void acceptURL(url);
          })
        : null;
    void (async () => {
      try {
        const url =
          Platform.OS !== 'web' ? await Linking.getInitialURL() : null;
        if (mounted && (!url || !(await acceptURL(url)))) await restore();
      } catch (error) {
        if (mounted)
          set((previous) => ({
            ...previous,
            status: 'error',
            error:
              error instanceof Error
                ? error.message
                : 'Could not restore sign-in. Please retry.',
          }));
      } finally {
        initializing = false;
      }
    })();
    const subscription = AppState.addEventListener('change', (value) => {
      if (
        value === 'active' &&
        !initializing &&
        (Platform.OS === 'web' || !nativeAuthBusy())
      )
        void restore();
    });
    return () => {
      subscription.remove();
      links?.remove();
      mounted = false;
      onDispose();
    };
  }, [restore, callbackError, set, onDispose]);
}
