import { useEffect, type ReactNode } from 'react';
import { Platform } from 'react-native';
import {
  Stack,
  useRouter,
  useSegments,
  ThemeProvider as NavigationThemeProvider,
  DarkTheme,
  DefaultTheme,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { NavigationBar } from 'expo-navigation-bar';
import { useReducedMotion } from 'react-native-reanimated';
import { useTheme } from '@/providers/ThemeProvider';
import { useAuth } from '@/features/auth/auth-context';
import { AccountProvider } from '@/providers/AccountProvider';
import { useStackOptions } from './use-stack-options';
import { ConfirmDialogProvider } from '@/providers/ConfirmDialogProvider';
import { TaskSelectionProvider } from '@/features/tasks/task-selection';

export function RootNavigator() {
  const auth = useAuth();
  const { colors, dark } = useTheme();
  const reduced = useReducedMotion();
  const stackOptions = useStackOptions();
  const router = useRouter();
  const segments = useSegments();
  const signedIn = auth.status === 'ready' && !!auth.user;
  useEffect(() => {
    if (auth.status === 'ready' && segments[0] === 'auth-callback')
      router.replace('/(tabs)/today');
  }, [auth.status, segments, router]);
  const navigationTheme = dark ? DarkTheme : DefaultTheme;
  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);
  return (
    <NavigationThemeProvider
      value={{
        ...navigationTheme,
        colors: {
          ...navigationTheme.colors,
          primary: colors['primary-text'],
          background: colors.background,
          card: colors.card,
          text: colors.foreground,
          border: colors.border,
        },
      }}
    >
      <StatusBar style={dark ? 'light' : 'dark'} />
      {Platform.OS === 'android' && (
        <NavigationBar style={dark ? 'light' : 'dark'} />
      )}
      <WorkspaceBoundary>
        <Stack
          screenOptions={{
            ...stackOptions,
            headerBackButtonMenuEnabled: false,
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="sign-in" options={{ headerShown: false }} />
          </Stack.Protected>
          <Stack.Screen name="auth-callback" options={{ headerShown: false }} />
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="task/[id]"
              options={{
                headerShown: false,
                presentation: 'transparentModal',
                contentStyle: { backgroundColor: 'transparent' },
                animation: reduced ? 'none' : 'fade',
                gestureEnabled: false,
              }}
            />
            <Stack.Screen name="project/[id]" options={{ title: 'Project' }} />
            <Stack.Screen
              name="project/edit"
              options={{
                title: 'Edit project',
                presentation:
                  Platform.OS === 'ios' ? 'fullScreenModal' : 'card',
              }}
            />

            <Stack.Screen name="projects" options={{ title: 'Projects' }} />
            <Stack.Screen name="week" options={{ headerShown: false }} />
            <Stack.Screen name="someday" options={{ headerShown: false }} />
            <Stack.Screen name="profile" options={{ title: 'Profile' }} />
            <Stack.Screen name="quick-find" options={{ title: 'Quick Find' }} />
            <Stack.Screen name="logbook" options={{ title: 'Logbook' }} />
            <Stack.Screen name="trash" options={{ title: 'Trash' }} />
          </Stack.Protected>
        </Stack>
      </WorkspaceBoundary>
    </NavigationThemeProvider>
  );
}

function WorkspaceBoundary({ children }: { children: ReactNode }) {
  const auth = useAuth();
  return auth.status === 'ready' && auth.user ? (
    <AccountProvider key={auth.user.id}>
      <TaskSelectionProvider>
        <ConfirmDialogProvider>{children}</ConfirmDialogProvider>
      </TaskSelectionProvider>
    </AccountProvider>
  ) : (
    children
  );
}
