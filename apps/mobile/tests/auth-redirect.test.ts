import { expect, test, vi } from 'vitest';
import { isRunningInExpoGo } from 'expo';
import * as Linking from 'expo-linking';
import { nativeAuthCallback } from '../src/lib/auth-redirect';

vi.mock('expo', () => ({ isRunningInExpoGo: vi.fn() }));
vi.mock('expo-linking', () => ({ createURL: vi.fn() }));

test('Expo Go hands back to the currently running project, not the installed app scheme', () => {
  vi.mocked(isRunningInExpoGo).mockReturnValue(true);
  vi.mocked(Linking.createURL).mockReturnValue(
    'exp://192.168.31.224:8081/--/auth-callback',
  );
  expect(nativeAuthCallback()).toBe(
    'exp://192.168.31.224:8081/--/auth-callback',
  );
  expect(Linking.createURL).toHaveBeenCalledWith('auth-callback');
});

test('installed builds keep their registered callback', () => {
  vi.mocked(isRunningInExpoGo).mockReturnValue(false);
  expect(nativeAuthCallback()).toBe('prajwal-todo://auth-callback');
});
