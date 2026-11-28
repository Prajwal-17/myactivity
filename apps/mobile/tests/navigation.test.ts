import { createRequire } from 'node:module';
import path from 'node:path';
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
  usePathname: () =>
    '/' +
    state.segments.filter((segment) => !segment.startsWith('(')).join('/'),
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
test('Router tab history returns through the previously visited screens', () => {
  // Exercise the same TabRouter used by Expo Router tabs, without mounting RN.
  const require = createRequire(import.meta.url);
  const { TabRouter } = require(
    path.join(
      path.dirname(require.resolve('expo-router/package.json')),
      'build/react-navigation/routers/TabRouter.js',
    ),
  );
  const router = TabRouter({
    initialRouteName: 'week',
    backBehavior: 'history',
  });
  const options = {
    routeNames: ['someday', 'week', 'projects', 'profile'],
    routeParamList: {},
    routeGetIdList: {},
  };
  let navigation = router.getInitialState(options);
  for (const name of ['someday', 'projects', 'profile'])
    navigation = router.getStateForAction(
      navigation,
      { type: 'JUMP_TO', payload: { name } },
      options,
    );
  for (const previous of ['projects', 'someday', 'week']) {
    navigation = router.getStateForAction(
      navigation,
      { type: 'GO_BACK' },
      options,
    );
    expect(navigation.routes[navigation.index].name).toBe(previous);
  }
  expect(
    router.getStateForAction(navigation, { type: 'GO_BACK' }, options),
  ).toBeNull();
});
