import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { QuickTaskButton } from './QuickTaskButton';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useAuth } from '@/features/auth/auth-context';
import { useTheme } from '@/providers/ThemeProvider';
import { SafeAreaView } from './ui/safe-area';
import { Text } from './ui/text';
import { InlineError, Status } from './ui/feedback';
import { useWorkspaceBack } from '@/navigation/use-workspace-back';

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
  useWorkspaceBack();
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
        headerTitleStyle: { fontFamily: 'Geist_600SemiBold', fontSize: 18 },
        headerRight: () => (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {actions}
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
            You’re offline. Changes save here and sync when you reconnect.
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
      {capture && workspace.ready && <QuickTaskButton onPress={add} />}
      {workspace.pending > 0 && (
        <View
          pointerEvents="none"
          className="absolute bottom-4 left-5 rounded-lg border border-border bg-popover px-3 py-2"
          accessibilityLiveRegion="polite"
        >
          <Text className="text-xs text-muted-foreground">
            {workspace.online ? 'Syncing…' : 'Saved on device'}
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
}
