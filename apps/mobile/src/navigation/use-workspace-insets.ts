import { useSegments } from 'expo-router';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const workspaceColumnWidth = 680;

export function useWorkspaceInsets() {
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const segments: readonly string[] = useSegments();
  const labelLines = fontScale > 1.3 ? 2 : 1;
  const tabBarHeight = 40 + Math.ceil(16 * Math.max(1, fontScale)) * labelLines;
  const inVisibleTab =
    segments[0] === '(tabs)' &&
    ['today', 'inbox', 'upcoming', 'lists'].includes(segments[1] ?? '');

  return {
    safeBottom: insets.bottom,
    safeLeft: insets.left,
    tabBarHeight,
    labelLines,
    bottomInset: inVisibleTab ? 0 : insets.bottom,
  };
}
