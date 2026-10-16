import * as SecureStore from 'expo-secure-store';
import { backend } from '@/lib/config';
import { createNativeAuthStore } from '@/features/auth/session/native-auth-store';

export const nativeAuthStore = createNativeAuthStore(
  {
    ...SecureStore,
    getItemAsync: async (key: string) => {
      const value = await SecureStore.getItemAsync(key);
      if (value) return value;
      const previous = key.replace('myactivity-native-', 'todo-native-');
      if (previous === key) return null;
      const legacy = await SecureStore.getItemAsync(previous);
      if (legacy) {
        await SecureStore.setItemAsync(key, legacy);
        await SecureStore.deleteItemAsync(previous);
      }
      return legacy;
    },
  },
  // Migrate legacy credentials without prompting an existing installation again.
  `myactivity-native-${backend.origin.replace(/[^a-zA-Z0-9.-]/g, '_')}`,
);

export async function nativeSessionHeaders(
  expectedUserId?: string,
): Promise<Record<string, string>> {
  const session = await nativeAuthStore.session();
  if (expectedUserId && session?.userId !== expectedUserId)
    throw new Error('The account changed. This operation was stopped.');
  return session ? { Authorization: `Bearer ${session.token}` } : {};
}
