import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import { ScreenHeader } from './ScreenHeader';
import { useTheme } from '@/providers/ThemeProvider';

export function TabStack() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        header:
          Platform.OS === 'ios'
            ? undefined
            : (props) => <ScreenHeader {...props} />,
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.foreground,
        headerTitleStyle: { fontFamily: 'Geist_600SemiBold', fontSize: 18 },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
