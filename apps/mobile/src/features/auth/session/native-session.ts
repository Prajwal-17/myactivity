import * as SecureStore from 'expo-secure-store';
import { backend } from '@/lib/config';
import { createNativeAuthStore } from '@/features/auth/session/native-auth-store';

export const nativeAuthStore = createNativeAuthStore(
  SecureStore,
  // Storage keys are stable across branding changes.
  `todo-native-${backend.origin.replace(/[^a-zA-Z0-9.-]/g, '_')}`,
);

export async function nativeSessionHeaders(
  expectedUserId?: string,
): Promise<Record<string, string>> {
  const session = await nativeAuthStore.session();
  if (expectedUserId && session?.userId !== expectedUserId)
    throw new Error('The account changed. This operation was stopped.');
  return session ? { Authorization: `Bearer ${session.token}` } : {};
}
