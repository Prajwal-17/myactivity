import type { ExpoConfig } from 'expo/config';
import {
  light,
  dark,
} from '../../packages/shared/src/design-tokens/colors.generated.ts';

const development = process.env.APP_VARIANT === 'development';
const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
if (
  process.env.MYACTIVITY_NATIVE_BUILD === '1' &&
  !process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID
)
  throw new Error(
    'Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID before creating a native build.',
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

if (process.env.MYACTIVITY_NATIVE_BUILD === '1' && !development) {
  const origin = URL.parse(process.env.EXPO_PUBLIC_API_URL ?? '');
  if (
    !origin ||
    origin.protocol !== 'https:' ||
    origin.username ||
    origin.password ||
    origin.pathname !== '/' ||
    origin.search ||
    origin.hash
  )
    throw new Error(
      'Set EXPO_PUBLIC_API_URL to the HTTPS backend origin before creating a production native build.',
    );
}

const config: ExpoConfig = {
  name: development ? 'MyActivity Dev' : 'MyActivity',
  slug: 'myactivity',
  owner: 'prajwal-17',
  version: '0.1.0',
  scheme: development ? 'prajwal-myactivity-dev' : 'prajwal-myactivity',
  extra: { developmentBuild: development, eas: { projectId } },
  runtimeVersion: { policy: 'fingerprint' },
  updates: {
    url: `https://u.expo.dev/${projectId}`,
    requestHeaders: { 'expo-channel-name': channel },
    checkAutomatically: 'ON_LOAD',
    fallbackToCacheTimeout: 0,
  },
  orientation: 'portrait',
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
    versionCode: 1,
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
    './plugins/with-task-share.cjs',
    'expo-router',
    'expo-secure-store',
    'expo-font',
    'expo-updates',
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
        backgroundColor: light.background,
        image: './assets/icon.png',
        imageWidth: 80,
        dark: { backgroundColor: dark.background },
      },
    ],
  ],
  experiments: { typedRoutes: true },
};
export default config;
