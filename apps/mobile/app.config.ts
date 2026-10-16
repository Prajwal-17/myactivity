import type { ExpoConfig } from 'expo/config';

const development = process.env.APP_VARIANT === 'development';

if (process.env.EAS_BUILD_PROFILE === 'production') {
  const origin = process.env.EXPO_PUBLIC_API_URL;
  if (!origin || !/^https:\/\/[^/]+\/?$/.test(origin))
    throw new Error(
      'Set EXPO_PUBLIC_API_URL to the HTTPS backend origin in the EAS production environment.',
    );
}

const config: ExpoConfig = {
  name: development ? 'ToDo Dev' : 'ToDo',
  slug: 'todo',
  version: '1.0.0',
  scheme: development ? 'prajwal-todo-dev' : 'prajwal-todo',
  extra: { developmentBuild: development },
  orientation: 'default',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  ios: {
    bundleIdentifier: development ? 'com.prajwal.todo.dev' : 'com.prajwal.todo',
    supportsTablet: false,
    infoPlist: {
      CADisableMinimumFrameDurationOnPhone: true,
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: development ? 'com.prajwal.todo.dev' : 'com.prajwal.todo',
    // Keep system Back on React Navigation's dismissal/unsaved-draft path.
    // Predictive activity dismissal can otherwise bypass it on Android.
    predictiveBackGestureEnabled: false,
    softwareKeyboardLayoutMode: 'resize',
  },
  plugins: [
    ...(development ? ['./plugins/with-development-network.cjs'] : []),
    'expo-router',
    'expo-secure-store',
    'expo-font',
    'expo-web-browser',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#f6f6f4',
        image: './assets/icon.png',
        imageWidth: 80,
        dark: { backgroundColor: '#141414' },
      },
    ],
  ],
  experiments: { typedRoutes: true },
};
export default config;
