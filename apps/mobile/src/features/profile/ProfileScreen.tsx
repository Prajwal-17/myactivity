import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Stack } from 'expo-router';
import { ChevronLeft, LogOut } from 'lucide-react-native';
import { HeaderIconButton } from '@/components/ui/HeaderIconButton';
import { SafeAreaView } from '@/components/ui/safe-area';
import { useConfirm } from '@/providers/ConfirmDialogProvider';
import { useAuth } from '@/features/auth/auth-context';
import { useTheme } from '@/providers/ThemeProvider';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { InlineError } from '@/components/ui/feedback';
import { AppearanceSettings } from './AppearanceSettings';
import { useWorkspaceBack } from '@/navigation/use-workspace-back';
import { useWorkspaceInsets } from '@/navigation/use-workspace-insets';
import { ProfileAvatar } from './ProfileAvatar';

export function ProfileScreen() {
  const goBack = useWorkspaceBack();
  const { bottomInset } = useWorkspaceInsets();
  const auth = useAuth();
  const confirm = useConfirm();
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
      <Stack.Screen
        options={{
          title: 'Profile',
          headerLeft: () => (
            <HeaderIconButton
              icon={ChevronLeft}
              label="Go back"
              onPress={goBack}
            />
          ),
        }}
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 24,
          paddingBottom: bottomInset + 32,
        }}
        scrollIndicatorInsets={{ bottom: bottomInset }}
      >
        <View className="flex-row items-center gap-4 pb-6">
          <ProfileAvatar email={auth.user?.email} size={48} />
          <View className="min-w-0 flex-1 gap-1">
            <Text className="font-medium text-base">Your account</Text>
            <Text selectable className="text-sm text-muted-foreground">
              {auth.user?.email}
            </Text>
          </View>
        </View>
        <AppearanceSettings />
        <View className="border-t border-border pt-4">
          <Button
            variant="ghost"
            className="justify-start gap-3 px-3"
            disabled={busy || workspace.pending > 0 || !workspace.online}
            onPress={() =>
              confirm({
                title: 'Sign out?',
                message:
                  'Your tasks will stay in your account. You can sign in again on this device.',
                icon: 'sign-out',
                confirmLabel: 'Sign out',
                onConfirm: () => void signOut(),
              })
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
