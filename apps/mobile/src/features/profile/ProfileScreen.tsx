import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Stack } from 'expo-router';
import { LogOut, UserCircle } from 'lucide-react-native';
import { SafeAreaView } from '@/components/ui/safe-area';
import { Alert } from '@/lib/alert';
import { useAuth } from '@/providers/AuthProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { useWorkspace } from '@/providers/WorkspaceProvider';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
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
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'Could not sign out. Please retry.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <SafeAreaView edges={['left', 'right']} className="flex-1 bg-background">
      <Stack.Screen options={{ title: 'Profile' }} />
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 24,
          paddingBottom: 32,
        }}
      >
        <View className="flex-row items-center gap-3 pb-7">
          <UserCircle
            size={30}
            strokeWidth={1.5}
            color={theme.colors['muted-foreground']}
          />
          <View className="min-w-0 flex-1 gap-1">
            <Text className="text-xs text-muted-foreground">Signed in as</Text>
            <Text selectable className="text-sm">
              {auth.user?.email}
            </Text>
          </View>
        </View>
        <View className="gap-3 border-t border-border py-5">
          <Text className="text-sm font-medium">Appearance</Text>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Appearance"
            className="flex-row flex-wrap gap-1 rounded-lg border border-border bg-secondary p-1"
          >
            {(['system', 'light', 'dark'] as const).map((value) => (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityLabel={value[0].toUpperCase() + value.slice(1)}
                accessibilityState={{ checked: theme.preference === value }}
                aria-checked={theme.preference === value}
                onPress={() => theme.setPreference(value)}
                className="min-h-12 min-w-20 flex-1 items-center justify-center rounded-md px-3 py-2"
                style={({ pressed }) => ({
                  backgroundColor:
                    theme.preference === value
                      ? theme.colors['primary-soft']
                      : pressed
                        ? theme.colors.accent
                        : 'transparent',
                })}
              >
                <Text
                  className="text-sm font-medium"
                  style={{
                    color:
                      theme.preference === value
                        ? theme.colors['primary-text']
                        : theme.colors['muted-foreground'],
                  }}
                >
                  {value[0].toUpperCase() + value.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View className="flex-row flex-wrap items-center justify-between gap-4 border-t border-border py-5">
          <Text className="text-sm">Time zone</Text>
          <Text className="text-sm text-muted-foreground">Asia/Kolkata</Text>
        </View>
        <View className="border-t border-border pt-4">
          <Button
            variant="ghost"
            className="self-start px-0"
            disabled={busy || workspace.pending > 0 || !workspace.online}
            onPress={() =>
              Alert.alert(
                'Sign out?',
                'Your tasks will stay in your account.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Sign out',
                    style: 'destructive',
                    onPress: () => void signOut(),
                  },
                ],
              )
            }
          >
            <LogOut size={18} color={theme.colors['destructive-foreground']} />
            <Text className="text-destructive-foreground">
              {busy ? 'Signing out…' : 'Sign out'}
            </Text>
          </Button>
        </View>
        {workspace.pending > 0 && (
          <Text className="text-xs text-muted-foreground">
            Wait for your changes to finish saving.
          </Text>
        )}
        {!workspace.online && (
          <Text className="text-sm text-muted-foreground">
            Reconnect to sign out of this device.
          </Text>
        )}
        {error && <InlineError message={error} retry={() => void signOut()} />}
      </ScrollView>
    </SafeAreaView>
  );
}
