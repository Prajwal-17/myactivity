import { beforeEach, expect, test, vi } from 'vitest';
import { useWorkspaceBack } from '../src/navigation/use-workspace-back';

const state = vi.hoisted(() => ({
  platform: 'android',
  segments: ['(tabs)', 'projects'],
  canGoBack: vi.fn(),
  replace: vi.fn(),
  listener: undefined as (() => boolean) | undefined,
  cleanup: undefined as (() => void) | undefined,
  remove: vi.fn(),
}));
vi.mock('react', () => ({ useCallback: (callback: unknown) => callback }));
vi.mock('react-native', () => ({
  Platform: {
    get OS() {
      return state.platform;
    },
  },
  BackHandler: {
    addEventListener: (_name: string, listener: () => boolean) => {
      state.listener = listener;
      return { remove: state.remove };
    },
  },
}));
vi.mock('expo-router', () => ({
  useRouter: () => ({ canGoBack: state.canGoBack, replace: state.replace }),
  useSegments: () => state.segments,
  useFocusEffect: (effect: () => (() => void) | undefined) => {
    state.cleanup = effect();
  },
}));
beforeEach(() => {
  vi.clearAllMocks();
  state.platform = 'android';
  state.segments = ['(tabs)', 'projects'];
  state.canGoBack.mockReturnValue(false);
  state.listener = undefined;
  state.cleanup = undefined;
});

test('system Back delegates to navigation when a stack or tab has history', () => {
  state.canGoBack.mockReturnValue(true);
  useWorkspaceBack();
  expect(state.listener?.()).toBe(false);
  expect(state.replace).not.toHaveBeenCalled();
  state.cleanup?.();
  expect(state.remove).toHaveBeenCalledOnce();
});
test('direct project and tab links return to their workspace instead of exiting', () => {
  useWorkspaceBack();
  expect(state.listener?.()).toBe(true);
  expect(state.replace).toHaveBeenLastCalledWith('/(tabs)/week');
  state.segments = ['project', '[id]'];
  useWorkspaceBack();
  expect(state.listener?.()).toBe(true);
  expect(state.replace).toHaveBeenLastCalledWith('/(tabs)/projects');
});
test('only the home screen with no history allows the Android system exit', () => {
  state.segments = ['(tabs)', 'week'];
  useWorkspaceBack();
  expect(state.listener?.()).toBe(false);
  expect(state.replace).not.toHaveBeenCalled();
  state.platform = 'ios';
  state.listener = undefined;
  useWorkspaceBack();
  expect(state.listener).toBeUndefined();
});
