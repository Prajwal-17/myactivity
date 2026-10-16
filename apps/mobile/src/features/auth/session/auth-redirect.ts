import { isRunningInExpoGo } from 'expo';
import * as Linking from 'expo-linking';
import Constants from 'expo-constants';

/** Google returns to the HTTPS backend; this is the final app handoff only. */
export function nativeAuthCallback(): string {
  return isRunningInExpoGo()
    ? Linking.createURL('auth-callback')
    : Constants.expoConfig?.extra?.developmentBuild === true
      ? 'prajwal-myactivity-dev://auth-callback'
      : 'prajwal-myactivity://auth-callback';
}
