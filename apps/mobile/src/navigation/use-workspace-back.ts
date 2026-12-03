import { useCallback } from 'react';
import { BackHandler, Platform } from 'react-native';
import { useFocusEffect, useRouter, useSegments } from 'expo-router';

/** Navigation owns normal stack/tab history. A direct link to a workspace
 * screen still has a useful parent, even when there is no previous entry. */
export function useWorkspaceBack() {
  const router = useRouter();
  const segments: readonly string[] = useSegments();
  const atHome = segments[0] === '(tabs)' && segments[1] === 'week';
  const project = segments[0] === 'project';
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return;
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          if (router.canGoBack() || atHome) return false;
          router.replace(project ? '/(tabs)/projects' : '/(tabs)/week');
          return true;
        },
      );
      return () => subscription.remove();
    }, [router, atHome, project]),
  );
}
