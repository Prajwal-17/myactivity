import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import type { User } from '@myactivity/shared/domain';
import { backend } from '@/lib/config';
import { nativeAuthStore } from './native-session';

const key = `myactivity.account:${backend.origin}`;
let writes: Promise<unknown> = Promise.resolve();
export async function cachedUser(): Promise<User | null> {
  await writes;
  const raw = await AsyncStorage.getItem(key);
  try {
    const user = JSON.parse(raw ?? 'null');
    if (typeof user?.id !== 'string' || typeof user?.email !== 'string')
      return null;
    if (
      Platform.OS !== 'web' &&
      (await nativeAuthStore.session())?.userId !== user.id
    )
      return null;
    return user;
  } catch {
    return null;
  }
}
export function rememberUser(user: User | null) {
  const save = async () => {
    if (user) await AsyncStorage.setItem(key, JSON.stringify(user));
    else await AsyncStorage.removeItem(key);
  };
  const result = writes.then(save, save);
  writes = result.catch(() => {});
  return result;
}
