import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Status } from '@/components/ui/feedback';
import { useAuth } from '@/features/auth/auth-context';

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function AuthCallbackScreen() {
  const { restore, status, error: sessionError } = useAuth();
  const params = useLocalSearchParams<{
    state?: string;
    token?: string;
    error?: string;
  }>();
  const state = first(params.state);
  const token = first(params.token);
  const error = first(params.error);
  const router = useRouter();
  const [failure, setFailure] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  useEffect(() => {
    let active = true;
    const completing =
      Platform.OS === 'web'
        ? restore()
        : Promise.reject(
            new Error('Use the Google sign-in button in the app.'),
          );
    void completing.then(
      () => {
        if (active) setFinished(true);
      },
      (error: unknown) => {
        if (active)
          setFailure(
            error instanceof Error
              ? error.message
              : 'Google sign-in could not finish.',
          );
      },
    );
    return () => {
      active = false;
    };
  }, [state, token, error, restore]);
  const message =
    failure ??
    ((status === 'signed-out' || status === 'error') &&
    (finished || (!state && !token && !error))
      ? (sessionError ??
        'The sign-in link is missing or could not be completed. Start a new sign-in.')
      : null);
  return message ? (
    <Status
      title="Sign-in could not finish"
      message={message}
      retry={() => router.replace('./sign-in')}
    />
  ) : (
    <Status title="Restoring your workspace" busy />
  );
}
