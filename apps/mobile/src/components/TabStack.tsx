import { Stack } from 'expo-router';
import { useTheme } from '@/providers/ThemeProvider';

export function TabStack() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.foreground,
        headerTitleStyle: { fontFamily: 'Geist_600SemiBold', fontSize: 24 },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
