import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/providers/AuthProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { useWorkspace } from '@/providers/WorkspaceProvider';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { InlineError } from '@/components/ui/feedback';

export function ProfileScreen() {
  const auth = useAuth();
  const theme = useTheme();
  const workspace = useWorkspace();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function signOut() {
    setBusy(true);
    setError(null);
    try {
      await auth.signOut();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Could not sign out. Please retry.',
      );
    } finally {
      setBusy(false);
    }
  }
  function confirm() {
    Alert.alert(
      'Sign out?',
      'Your session on this device will end. Your tasks stay in your account.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign out',
          style: 'destructive',
          onPress: () => void signOut(),
        },
      ],
    );
  }
  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      className="flex-1 bg-background"
    >
      <ScrollView contentContainerStyle={{ padding: 24, gap: 28 }}>
        <View className="gap-2">
          <Text className="font-semibold text-xl" role="heading">
            Your account
          </Text>
          <Text selectable>{auth.user?.email}</Text>
          <Text className="text-sm text-muted-foreground">
            The same workspace you use on the web.
          </Text>
        </View>
        <View className="gap-3">
          <Text className="font-medium" role="heading">
            Appearance
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {(['system', 'light', 'dark'] as const).map((value) => (
              <Button
                key={value}
                variant={theme.preference === value ? 'secondary' : 'ghost'}
                accessibilityState={{ selected: theme.preference === value }}
                onPress={() => theme.setPreference(value)}
              >
                <Text>{value[0].toUpperCase() + value.slice(1)}</Text>
              </Button>
            ))}
          </View>
        </View>
        <View className="gap-3">
          <Text className="font-medium" role="heading">
            When disconnected
          </Text>
          <Text className="text-muted-foreground">
            Loaded tasks and notes stay readable while this app is open.
            Changes, new notes, and private files require a connection. Task
            data is kept in memory and cleared when you sign out or close the
            app. Failed saves expose Retry and preserve unrelated changes.
          </Text>
          <Text className="text-muted-foreground">
            Scheduling follows Asia/Kolkata, matching the web workspace.
          </Text>
        </View>
        <Button
          variant="secondary"
          disabled={busy || workspace.pending > 0 || !workspace.online}
          onPress={confirm}
        >
          <Text>{busy ? 'Signing out…' : 'Sign out'}</Text>
        </Button>
        {workspace.pending > 0 && (
          <Text className="text-sm text-muted-foreground">
            Wait for your changes to save before signing out.
          </Text>
        )}
        {!workspace.online && (
          <Text className="text-sm text-muted-foreground">
            Reconnect to revoke this device’s session and sign out.
          </Text>
        )}
        {error && <InlineError message={error} retry={() => void signOut()} />}
      </ScrollView>
    </SafeAreaView>
  );
}
