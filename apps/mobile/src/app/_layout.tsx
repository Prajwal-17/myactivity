import '../global.css';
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
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { NavigationBar } from 'expo-navigation-bar';
import { useReducedMotion } from 'react-native-reanimated';
import { ThemeProvider, useTheme } from '@/providers/ThemeProvider';
import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import { AccountProvider } from '@/providers/WorkspaceProvider';
import { ScreenHeader } from '@/components/ScreenHeader';

export { ErrorBoundary } from 'expo-router';
void SplashScreen.preventAutoHideAsync();
export default function RootLayout() {
  const [fonts, error] = useFonts({
    Geist_400Regular: require('@expo-google-fonts/geist/400Regular/Geist_400Regular.ttf'),
    Geist_500Medium: require('@expo-google-fonts/geist/500Medium/Geist_500Medium.ttf'),
    Geist_600SemiBold: require('@expo-google-fonts/geist/600SemiBold/Geist_600SemiBold.ttf'),
  });
  if (!fonts && !error) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <ThemeProvider>
            <AuthProvider>
              <Navigation />
            </AuthProvider>
          </ThemeProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
function Navigation() {
  const auth = useAuth();
  const { colors, dark } = useTheme();
  const reduced = useReducedMotion();
  const router = useRouter();
  const segments = useSegments();
  const signedIn = auth.status === 'ready' && !!auth.user;
  useEffect(() => {
    if (auth.status === 'ready' && segments[0] === 'auth-callback')
      router.replace('/(tabs)/week');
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
            header:
              Platform.OS === 'ios'
                ? undefined
                : (props) => <ScreenHeader {...props} />,
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerTitleStyle: { fontFamily: 'Geist_600SemiBold' },
            headerBackButtonMenuEnabled: false,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: colors.background },
            animation: reduced ? 'fade' : 'default',
          }}
        >
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="sign-in" options={{ headerShown: false }} />
          </Stack.Protected>
          <Stack.Screen name="auth-callback" options={{ headerShown: false }} />
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen
              name="task/[id]"
              options={{
                title: 'Task',
                // A full-height editor keeps IME layout and draft guards in
                // the normal stack lifecycle; native form-sheet dismissal
                // can race usePreventRemove on Android.
                ...Platform.select({
                  android: { presentation: 'card' as const },
                  default: { presentation: 'fullScreenModal' as const },
                }),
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
            <Stack.Screen
              name="week/[weekStart]"
              options={{
                title: 'Weekly notes',
                presentation:
                  Platform.OS === 'ios' ? 'fullScreenModal' : 'card',
              }}
            />
            <Stack.Screen name="profile" options={{ title: 'Profile' }} />
          </Stack.Protected>
        </Stack>
      </WorkspaceBoundary>
    </NavigationThemeProvider>
  );
}

function WorkspaceBoundary({ children }: { children: ReactNode }) {
  const auth = useAuth();
  return auth.status === 'ready' && auth.user ? (
    <AccountProvider key={auth.user.id}>{children}</AccountProvider>
  ) : (
    children
  );
}
