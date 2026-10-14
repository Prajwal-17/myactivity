import type { ExpoConfig } from 'expo/config';

if (process.env.EAS_BUILD_PROFILE === 'production') {
  const origin = process.env.EXPO_PUBLIC_API_URL;
  if (!origin || !/^https:\/\/[^/]+\/?$/.test(origin))
    throw new Error(
      'Set EXPO_PUBLIC_API_URL to the HTTPS backend origin in the EAS production environment.',
    );
}

const config: ExpoConfig = {
  name: 'ToDo',
  slug: 'todo',
  version: '1.0.0',
  scheme: 'prajwal-todo',
  orientation: 'default',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  ios: {
    bundleIdentifier: 'com.prajwal.todo',
    supportsTablet: false,
    infoPlist: {
      CADisableMinimumFrameDurationOnPhone: true,
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: 'com.prajwal.todo',
    predictiveBackGestureEnabled: true,
    softwareKeyboardLayoutMode: 'resize',
  },
  plugins: [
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
