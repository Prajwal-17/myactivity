import { Platform } from 'react-native';
import type { NativeStackNavigationOptions } from 'expo-router/native-stack';
import { useReducedMotion } from 'react-native-reanimated';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useTheme } from '@/providers/ThemeProvider';

export function useStackOptions(): NativeStackNavigationOptions {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  return {
    orientation: 'portrait',
    header:
      Platform.OS === 'ios'
        ? undefined
        : (props) => <ScreenHeader {...props} />,
    headerStyle: { backgroundColor: colors.background },
    headerTintColor: colors.foreground,
    headerTitleStyle: { fontFamily: 'Inter_600SemiBold', fontSize: 18 },
    headerShadowVisible: false,
    contentStyle: { backgroundColor: colors.background },
    animation: reduced
      ? 'none'
      : Platform.OS === 'android'
        ? 'slide_from_right'
        : 'default',
  };
}
