import { createAuthClient } from 'better-auth/react';
import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { backend } from '@/lib/config';
import { nativeSessionHeaders } from '@/features/auth/session/native-session';

WebBrowser.maybeCompleteAuthSession();
export const authClient = createAuthClient({
  baseURL: backend.origin || 'https://localhost',
  fetchOptions: {
    timeout: 15_000,
    retry: 0,
    credentials: Platform.OS === 'web' ? 'include' : 'omit',
    async onRequest(context) {
      if (Platform.OS === 'web') return;
      const headers = await nativeSessionHeaders();
      if (headers.Authorization)
        context.headers.set('Authorization', headers.Authorization);
      context.headers.set('Origin', backend.origin);
    },
  },
});
