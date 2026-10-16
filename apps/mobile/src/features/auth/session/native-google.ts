import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import { backend } from '@/lib/config';
import { nativeAuthStore } from './native-session';

let busy = false;
export const nativeGoogleBusy = () => busy;
export async function signInNativeGoogle() {
  if (busy) throw new Error('A sign-in is already in progress.');
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  if (!webClientId || (Platform.OS === 'ios' && !iosClientId))
    throw new Error(
      'Google sign-in is not configured for this app. Set the Google OAuth client IDs and install a new native build.',
    );
  busy = true;
  const state = Crypto.randomUUID();
  try {
    const { GoogleOneTapSignIn, isSuccessResponse } =
      await import('react-native-nitro-google-signin');
    GoogleOneTapSignIn.configure({
      webClientId,
      iosClientId,
      offlineAccess: false,
    });
    await nativeAuthStore.begin({
      state,
      returnTo: 'native-google',
      createdAt: Date.now(),
    });
    await GoogleOneTapSignIn.checkPlayServices();
    const result = await GoogleOneTapSignIn.presentExplicitSignIn();
    if (!isSuccessResponse(result))
      throw new Error('Google sign-in was cancelled.');
    const response = await fetch(`${backend.origin}/api/auth/sign-in/social`, {
      method: 'POST',
      credentials: 'omit',
      signal: AbortSignal.timeout(20_000),
      headers: { 'Content-Type': 'application/json', Origin: backend.origin },
      body: JSON.stringify({
        provider: 'google',
        idToken: { token: result.data.idToken },
      }),
    });
    const data = await response.json();
    const token = response.headers.get('set-auth-token');
    if (!response.ok || !token || typeof data.user?.id !== 'string')
      throw new Error(data.message ?? 'Google sign-in could not be completed.');
    await nativeAuthStore.commit(state, { token, userId: data.user.id });
  } finally {
    try {
      await nativeAuthStore.cancel(state);
    } finally {
      busy = false;
    }
  }
}
export async function signOutNativeGoogle() {
  const { GoogleOneTapSignIn } =
    await import('react-native-nitro-google-signin');
  await GoogleOneTapSignIn.signOut();
}
