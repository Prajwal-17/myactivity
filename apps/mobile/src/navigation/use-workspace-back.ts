import { useCallback } from 'react';
import { BackHandler, Platform } from 'react-native';
import { useFocusEffect, useRouter, useSegments } from 'expo-router';

/** Let the navigator unwind its stack and tab history first. */
export function useWorkspaceBack() {
  const router = useRouter();
  const [root, tab, screen]: readonly string[] = useSegments();
  const atHome = root === '(tabs)' && tab === 'today';
  const nestedList = root === '(tabs)' && tab === 'lists' && !!screen;
  const parent =
    root === 'project'
      ? '/projects'
      : nestedList ||
          root === 'projects' ||
          root === 'trash' ||
          root === 'logbook' ||
          root === 'quick-find' ||
          root === 'profile'
        ? '/(tabs)/lists'
        : '/(tabs)/today';

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return;
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          if (router.canGoBack() || atHome) return false;
          router.replace(parent);
          return true;
        },
      );
      return () => subscription.remove();
    }, [router, atHome, parent]),
  );
  return () => {
    if (router.canGoBack()) router.back();
    else if (atHome) router.navigate('/(tabs)/lists');
    else router.replace(parent);
  };
}
