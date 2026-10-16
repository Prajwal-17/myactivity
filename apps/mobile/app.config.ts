import type { ExpoConfig } from 'expo/config';

const development = process.env.APP_VARIANT === 'development';
const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
if (
  process.env.EAS_BUILD_PLATFORM &&
  !process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID
)
  throw new Error(
    'Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID before creating a native build.',
  );
if (process.env.EAS_BUILD_PLATFORM === 'ios' && !googleIosClientId)
  throw new Error(
    'Set EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID before creating an iOS build.',
  );
const projectId = '4c272ae4-bcbb-48d9-8e23-3376abd6b167';
const channel =
  process.env.MYACTIVITY_UPDATE_CHANNEL ??
  (development ? 'development' : 'production');

if (!['development', 'preview', 'production'].includes(channel))
  throw new Error('Use a development, preview, or production update channel.');
if (development !== (channel === 'development'))
  throw new Error(
    'Development clients must use the development update channel.',
  );

if (process.env.EAS_BUILD_PROFILE === 'production') {
  const origin = process.env.EXPO_PUBLIC_API_URL;
  if (!origin || !/^https:\/\/[^/]+\/?$/.test(origin))
    throw new Error(
      'Set EXPO_PUBLIC_API_URL to the HTTPS backend origin in the EAS production environment.',
    );
}

const config: ExpoConfig = {
  name: development ? 'MyActivity Dev' : 'MyActivity',
  slug: 'myactivity',
  owner: 'prajwal-17',
  version: '1.0.0',
  scheme: development ? 'prajwal-myactivity-dev' : 'prajwal-myactivity',
  extra: { developmentBuild: development, eas: { projectId } },
  runtimeVersion: { policy: 'fingerprint' },
  updates: {
    url: `https://u.expo.dev/${projectId}`,
    requestHeaders: { 'expo-channel-name': channel },
    checkAutomatically: 'ON_LOAD',
    fallbackToCacheTimeout: 0,
  },
  orientation: 'default',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  ios: {
    bundleIdentifier: development
      ? 'com.prajwal.myactivity.dev'
      : 'com.prajwal.myactivity',
    supportsTablet: false,
    infoPlist: {
      CADisableMinimumFrameDurationOnPhone: true,
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: development
      ? 'com.prajwal.myactivity.dev'
      : 'com.prajwal.myactivity',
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
    'expo-updates',
    ['expo-build-properties', { ios: { enableSceneSupport: true } }],
    ...(googleIosClientId
      ? [
          [
            'react-native-nitro-google-signin',
            { iosUrlScheme: googleIosClientId.split('.').reverse().join('.') },
          ] as [string, { iosUrlScheme: string }],
        ]
      : []),
    ...(googleIosClientId ? ['./plugins/with-google-auth.cjs'] : []),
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
