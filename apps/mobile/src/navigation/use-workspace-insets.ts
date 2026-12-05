import { useSegments } from 'expo-router';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const workspaceColumnWidth = 680;

export function useWorkspaceInsets() {
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const segments: readonly string[] = useSegments();
  const labelLines = fontScale > 1.3 ? 2 : 1;
  const tabBarHeight = 48 + Math.ceil(16 * Math.max(1, fontScale)) * labelLines;
  const rail = width >= 760;
  const inVisibleTab =
    segments[0] === '(tabs)' &&
    ['today', 'upcoming', 'lists'].includes(segments[1] ?? '');

  return {
    safeBottom: insets.bottom,
    safeLeft: insets.left,
    tabBarHeight,
    labelLines,
    rail,
    bottomInset:
      inVisibleTab && !rail ? insets.bottom + tabBarHeight : insets.bottom,
  };
}
