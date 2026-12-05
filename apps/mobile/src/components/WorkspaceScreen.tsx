import type { ReactNode } from 'react';
import type { UndatedTaskList } from '@myactivity/shared/domain/task-lists';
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
import {
  useWorkspaceInsets,
  workspaceColumnWidth,
} from '@/navigation/use-workspace-insets';

export function WorkspaceScreen({
  title,
  titleIcon,
  children,
  actions,
  feedback,
  date,
  projectId,
  sectionId,
  list,
  capture = true,
  resourceName = 'tasks',
}: {
  title: string;
  titleIcon?: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  feedback?: ReactNode;
  date?: string;
  projectId?: string;
  sectionId?: string;
  list?: UndatedTaskList;
  capture?: boolean;
  resourceName?: string;
}) {
  const workspace = useWorkspace();
  const auth = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const { bottomInset } = useWorkspaceInsets();
  useWorkspaceBack();
  const add = () =>
    router.push({
      pathname: '/task/[id]',
      params: {
        id: 'new',
        ...(date ? { date } : {}),
        ...(projectId ? { projectId } : {}),
        ...(sectionId ? { sectionId } : {}),
        ...(list ? { list } : {}),
      },
    });
  const header = (
    <Stack.Screen
      options={{
        title,
        headerTitleStyle: { fontFamily: 'Inter_600SemiBold', fontSize: 18 },
        headerTitle: titleIcon
          ? () => (
              <View className="min-w-0 flex-row items-center gap-2 px-1">
                {titleIcon}
                <Text
                  role="heading"
                  numberOfLines={1}
                  className="min-w-0 shrink font-semibold text-2xl tracking-tight"
                >
                  {title}
                </Text>
              </View>
            )
          : undefined,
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
                ? `Loading your ${resourceName}`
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
            message={`Could not refresh. Showing your loaded ${resourceName}.`}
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
      <View
        style={{
          flex: 1,
          minHeight: 0,
          width: '100%',
          maxWidth: workspaceColumnWidth,
          alignSelf: 'center',
        }}
      >
        {children}
        {capture && <QuickTaskButton onPress={add} />}
        {feedback}
      </View>
      {!feedback && workspace.pending > 0 && (
        <View
          pointerEvents="none"
          className="absolute left-5 max-w-[60%] rounded-lg border border-border bg-popover px-3 py-2"
          style={{ bottom: bottomInset + 16 }}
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
