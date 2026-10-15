import { useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Platform, View } from 'react-native';
import { ListChecks } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { InlineError, Status } from '@/components/ui/feedback';
import { useAuth } from '@/providers/AuthProvider';
import { useTheme } from '@/providers/ThemeProvider';

export function SignInScreen() {
  const auth = useAuth();
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function signIn() {
    setBusy(true);
    setError(null);
    try {
      await auth.signIn();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Sign-in failed. Please retry.',
      );
    } finally {
      setBusy(false);
    }
  }
  if (auth.status === 'checking')
    return <Status title="Checking your session" busy />;
  if (auth.status === 'error')
    return (
      <Status
        title="Could not connect"
        message={auth.error ?? undefined}
        retry={() => void auth.restore()}
      />
    );
  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-1 justify-center gap-5 px-7">
        <ListChecks
          size={40}
          color={colors['primary-text']}
          {...Platform.select({
            web: { 'aria-hidden': true as const },
            native: { accessibilityElementsHidden: true },
          })}
        />
        <Text className="font-semibold text-3xl" role="heading">
          A little room to focus.
        </Text>
        <Text className="text-muted-foreground">
          Your tasks, projects, and week. Sign in with your existing ToDo
          account.
        </Text>
        <Button
          disabled={busy}
          accessibilityState={{ busy }}
          onPress={() => void signIn()}
        >
          <Text>{busy ? 'Opening Google…' : 'Continue with Google'}</Text>
        </Button>
        {(error || auth.error) && (
          <InlineError
            message={error || auth.error!}
            retry={() => void signIn()}
          />
        )}
        <Text className="text-sm text-muted-foreground">
          Only accounts allowed by your ToDo workspace can sign in. A connection
          is required.
        </Text>
      </View>
    </SafeAreaView>
  );
}
