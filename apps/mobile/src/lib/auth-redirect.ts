import { isRunningInExpoGo } from 'expo';
import * as Linking from 'expo-linking';

/** Google returns to the HTTPS backend; this is the final app handoff only. */
export function nativeAuthCallback(): string {
  return isRunningInExpoGo()
    ? Linking.createURL('auth-callback')
    : 'prajwal-todo://auth-callback';
}
