import { useSegments } from 'expo-router';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing } from '@myactivity/shared/design-tokens';

export function useWorkspaceInsets() {
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const segments = useSegments();
  // Larger labels can wrap without shrinking the user's preferred text size.
  const labelLines = fontScale > 1.3 ? Math.ceil(fontScale) : 1;
  const tabBarHeight = 52 + Math.ceil(16 * Math.max(1, fontScale)) * labelLines;
  const tabBarBottom = insets.bottom + spacing.compact + spacing.tight;
  const tabBarSideInset = Math.max(
    Math.max(insets.left, insets.right) + spacing.row,
    (width - 480) / 2,
  );
  return {
    tabBarHeight,
    tabBarBottom,
    tabBarSideInset,
    labelLines,
    bottomInset:
      segments[0] === '(tabs)' ? tabBarBottom + tabBarHeight : insets.bottom,
  };
}
