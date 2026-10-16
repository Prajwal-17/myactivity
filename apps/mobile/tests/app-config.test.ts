import { afterEach, expect, test, vi } from 'vitest';
import profiles from '../eas.json';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

test('native OTA channels match EAS profiles and keep development clients isolated', async () => {
  for (const [profile, settings] of Object.entries(profiles.build)) {
    const build =
      'extends' in settings
        ? { ...profiles.build.development, ...settings }
        : settings;
    vi.resetModules();
    for (const [key, value] of Object.entries(build.env))
      vi.stubEnv(key, value);
    vi.stubEnv('EAS_BUILD_PROFILE', profile);
    const { default: config } = await import('../app.config');
    expect(config.updates?.requestHeaders?.['expo-channel-name']).toBe(
      build.channel,
    );
    expect(config.runtimeVersion).toEqual({ policy: 'fingerprint' });
    expect(config.updates?.url).toBe(
      `https://u.expo.dev/${config.extra?.eas.projectId}`,
    );
    const development = build.env.APP_VARIANT === 'development';
    expect(config.extra?.developmentBuild).toBe(development);
    expect(config.android?.package?.endsWith('.dev')).toBe(development);
    expect(config.updates?.checkAutomatically).toBe('ON_LOAD');
    expect(config.updates?.fallbackToCacheTimeout).toBe(0);
  }
});

test('development bypass cannot be packaged on preview or production update channels', async () => {
  for (const channel of ['preview', 'production']) {
    vi.resetModules();
    vi.stubEnv('APP_VARIANT', 'development');
    vi.stubEnv('MYACTIVITY_UPDATE_CHANNEL', channel);
    await expect(import('../app.config')).rejects.toThrow(
      'Development clients',
    );
  }
  vi.resetModules();
  vi.stubEnv('APP_VARIANT', 'production');
  vi.stubEnv('MYACTIVITY_UPDATE_CHANNEL', 'development');
  await expect(import('../app.config')).rejects.toThrow('Development clients');
  vi.resetModules();
  vi.stubEnv('MYACTIVITY_UPDATE_CHANNEL', 'unknown');
  await expect(import('../app.config')).rejects.toThrow('update channel');
});

test('iOS Google config uses the reversed OAuth scheme and Expo scene lifecycle', async () => {
  vi.stubEnv('APP_VARIANT', 'production');
  vi.stubEnv('MYACTIVITY_UPDATE_CHANNEL', 'production');
  vi.stubEnv(
    'EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID',
    '123-ios.apps.googleusercontent.com',
  );
  const { default: config } = await import('../app.config');
  expect(config.plugins).toContainEqual([
    'react-native-nitro-google-signin',
    { iosUrlScheme: 'com.googleusercontent.apps.123-ios' },
  ]);
  expect(config.plugins).toContainEqual([
    'expo-build-properties',
    { ios: { enableSceneSupport: true } },
  ]);
  expect(config.plugins).toContain('./plugins/with-google-auth.cjs');
});

test('Google iOS URL handling preserves the Expo forwarding chain and is repeatable', async () => {
  const { createRequire } = await import('node:module');
  const { googleUrlHandler } = createRequire(import.meta.url)(
    '../plugins/with-google-auth.cjs',
  );
  const original =
    'import Expo\npublic override func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {\n return super.application(app, open: url, options: options) || RCTLinkingManager.application(app, open: url, options: options)\n}';
  const updated = googleUrlHandler(original);
  expect(updated).toContain(
    'GIDSignIn.sharedInstance.handle(url) || super.application',
  );
  expect(updated).toContain('RCTLinkingManager.application');
  expect(googleUrlHandler(updated)).toBe(updated);
  expect(() => googleUrlHandler('unsupported delegate')).toThrow(
    'standard Expo',
  );
});
