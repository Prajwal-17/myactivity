import type { ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useWorkspace } from '@/providers/WorkspaceProvider';
import { useAuth } from '@/providers/AuthProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { SafeAreaView } from './ui/safe-area';
import { Text } from './ui/text';
import { Button } from './ui/button';
import { InlineError, Status } from './ui/feedback';

export function WorkspaceScreen({
  title,
  children,
  actions,
  date,
  projectId,
  capture = true,
}: {
  title: string;
  children: ReactNode;
  actions?: ReactNode;
  date?: string;
  projectId?: string;
  capture?: boolean;
}) {
  const workspace = useWorkspace();
  const auth = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const add = () =>
    router.push({
      pathname: '/task/[id]',
      params: {
        id: 'new',
        ...(date ? { date } : {}),
        ...(projectId ? { projectId } : {}),
      },
    });
  const header = (
    <Stack.Screen
      options={{
        title,
        headerTitleStyle: { fontFamily: 'Geist_600SemiBold', fontSize: 24 },
        headerRight: () => (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {actions}
            {capture && Platform.OS === 'ios' && (
              <Button
                variant="ghost"
                size="icon"
                accessibilityLabel="Add task"
                onPress={add}
                disabled={!workspace.online}
              >
                <Plus size={23} color={colors['primary-text']} />
              </Button>
            )}
          </View>
        ),
      }}
    />
  );
  if (!workspace.ready)
    return (
      <>
        {header}
        <Status
          title={
            workspace.error
              ? 'Could not load your workspace'
              : workspace.online
                ? 'Loading your tasks'
                : 'You’re offline'
          }
          message={
            workspace.error
              ? 'Check your connection and try again.'
              : !workspace.online
                ? 'Connect to load your workspace.'
                : undefined
          }
          busy={workspace.loading && workspace.online}
          retry={
            workspace.error || !workspace.online
              ? () => void workspace.refresh()
              : undefined
          }
        />
      </>
    );
  return (
    <SafeAreaView
      edges={['left', 'right']}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      {header}
      {!workspace.online && (
        <View
          className="border-b border-border px-5 py-3"
          accessibilityLiveRegion="polite"
        >
          <Text className="text-sm text-muted-foreground">
            You’re offline. Your loaded tasks are still here. Reconnect to save.
          </Text>
        </View>
      )}
      {auth.error && (
        <View className="px-5">
          <InlineError
            message="Could not refresh your session."
            retry={() => void auth.restore()}
          />
        </View>
      )}
      {workspace.error && (
        <View className="px-5">
          <InlineError
            message="Could not refresh. Showing your loaded tasks."
            retry={() => void workspace.refresh()}
          />
        </View>
      )}
      {workspace.failures.map((failure) => (
        <View className="px-5" key={failure.id}>
          <InlineError
            message={failure.message}
            retry={() => void workspace.retry(failure)}
          />
        </View>
      ))}
      <View style={{ flex: 1, minHeight: 0 }}>{children}</View>
      {workspace.pending > 0 && (
        <View
          pointerEvents="none"
          className="absolute bottom-4 left-5 rounded-lg border border-border bg-popover px-3 py-2"
          accessibilityLiveRegion="polite"
        >
          <Text className="text-xs text-muted-foreground">Saving…</Text>
        </View>
      )}
      {capture && Platform.OS !== 'ios' && (
        <Button
          accessibilityLabel="Add task"
          disabled={!workspace.online}
          onPress={add}
          className="absolute bottom-4 right-4 size-14 rounded-full"
        >
          <Plus
            size={25}
            color={colors['primary-foreground']}
            strokeWidth={1.8}
          />
        </Button>
      )}
    </SafeAreaView>
  );
}
