import { createAuthClient } from 'better-auth/react';
import { expoClient } from '@better-auth/expo/client';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { backend } from './config';

WebBrowser.maybeCompleteAuthSession();
export const authClient = createAuthClient({
  baseURL: backend.origin || 'https://localhost',
  plugins: [
    expoClient({
      scheme: 'prajwal-todo',
      storagePrefix: `todo-${backend.origin.replace(/[^a-zA-Z0-9.-]/g, '_')}`,
      storage: SecureStore,
      disableCache: true,
    }),
  ],
});
