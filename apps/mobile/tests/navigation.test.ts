import { beforeEach, expect, test, vi } from 'vitest';
import { useWorkspaceBack } from '../src/navigation/use-workspace-back';
import Index from '../src/app/index';

const state = vi.hoisted(() => ({
  platform: 'android',
  segments: ['(tabs)', 'upcoming'],
  canGoBack: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  navigate: vi.fn(),
  listener: undefined as (() => boolean) | undefined,
  cleanup: undefined as (() => void) | undefined,
  remove: vi.fn(),
  auth: { status: 'signed-out', user: null as { id: string } | null },
}));
vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  useCallback: (callback: unknown) => callback,
}));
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
  Redirect: () => null,
  useRouter: () => ({
    canGoBack: state.canGoBack,
    replace: state.replace,
    back: state.back,
    navigate: state.navigate,
  }),
  useSegments: () => state.segments,
  useFocusEffect: (effect: () => (() => void) | undefined) => {
    state.cleanup = effect();
  },
}));
vi.mock('@/features/auth/auth-context', () => ({ useAuth: () => state.auth }));
beforeEach(() => {
  vi.clearAllMocks();
  state.platform = 'android';
  state.segments = ['(tabs)', 'upcoming'];
  state.canGoBack.mockReturnValue(false);
  state.listener = undefined;
  state.cleanup = undefined;
});

test('the app entry opens sign-in or the workspace for the current session', () => {
  state.auth = { status: 'signed-out', user: null };
  expect(Index().props.href).toBe('/sign-in');
  state.auth = { status: 'checking', user: null };
  expect(Index().props.href).toBe('/sign-in');
  state.auth = { status: 'ready', user: { id: 'account' } };
  expect(Index().props.href).toBe('/(tabs)/today');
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
  expect(state.replace).toHaveBeenLastCalledWith('/(tabs)/today');
  state.segments = ['project', '[id]'];
  useWorkspaceBack();
  expect(state.listener?.()).toBe(true);
  expect(state.replace).toHaveBeenLastCalledWith('/projects');
});
test('visible back follows history or returns direct links to their parent', () => {
  state.segments = ['(tabs)', 'lists', '[view]'];
  const back = useWorkspaceBack();
  back();
  expect(state.replace).toHaveBeenCalledWith('/(tabs)/lists');
  state.canGoBack.mockReturnValue(true);
  back();
  expect(state.back).toHaveBeenCalledOnce();
});
test('only the home screen with no history allows the Android system exit', () => {
  state.segments = ['(tabs)', 'today'];
  useWorkspaceBack();
  expect(state.listener?.()).toBe(false);
  expect(state.replace).not.toHaveBeenCalled();
  state.platform = 'ios';
  state.listener = undefined;
  useWorkspaceBack();
  expect(state.listener).toBeUndefined();
});
