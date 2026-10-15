import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from '@/components/ui/safe-area';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { InlineError, Status } from '@/components/ui/feedback';
import { Logo } from '@/components/Logo';
import { useAuth } from '@/providers/AuthProvider';

export function SignInScreen() {
  const auth = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function signIn() {
    setBusy(true);
    setError(null);
    try {
      await auth.signIn();
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'Could not sign in. Please try again.',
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
        message={auth.error ?? 'Check your connection and try again.'}
        retry={() => void auth.restore()}
      />
    );
  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          padding: 24,
        }}
      >
        <View className="w-full max-w-sm self-center">
          <View className="items-center">
            <Logo />
          </View>
          <View className="mt-10 gap-5 border-t border-border pt-8">
            <View className="gap-2">
              <Text
                role="heading"
                className="text-center font-semibold text-2xl"
              >
                Sign in to ToDo
              </Text>
              <Text className="text-center text-sm text-muted-foreground">
                Your tasks, projects, and week. In one place.
              </Text>
            </View>
            <Button
              variant="outline"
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
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
