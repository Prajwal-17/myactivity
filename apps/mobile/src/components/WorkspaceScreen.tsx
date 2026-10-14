import type { ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Plus, UserRound } from 'lucide-react-native';
import { useWorkspace } from '@/providers/WorkspaceProvider';
import { useAuth } from '@/providers/AuthProvider';
import { useTheme } from '@/providers/ThemeProvider';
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
  topInset = true,
}: {
  title: string;
  children: ReactNode;
  actions?: ReactNode;
  date?: string;
  projectId?: string;
  capture?: boolean;
  topInset?: boolean;
}) {
  const workspace = useWorkspace();
  const auth = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  if (!workspace.ready)
    return (
      <SafeAreaView edges={['top']} className="flex-1 bg-background">
        <Status
          title={
            workspace.error
              ? 'Could not load your workspace'
              : workspace.online
                ? 'Loading your workspace'
                : 'You’re disconnected'
          }
          message={
            workspace.error ??
            (!workspace.online
              ? 'Reconnect to load your tasks. No task data is stored on this device between launches.'
              : undefined)
          }
          busy={workspace.loading && workspace.online}
          retry={() => void workspace.refresh()}
        />
      </SafeAreaView>
    );
  return (
    <SafeAreaView
      edges={topInset ? ['top', 'left', 'right'] : ['left', 'right']}
      className="flex-1 bg-background"
    >
      <View className="flex-row items-center justify-between gap-3 px-5 pb-2 pt-3">
        <Text
          className="min-w-0 flex-1 font-semibold text-[25px] tracking-[-0.5px]"
          role="heading"
        >
          {title}
        </Text>
        <Button
          variant="ghost"
          size="icon"
          accessibilityLabel="Open profile"
          onPress={() => router.push('/profile')}
        >
          <UserRound size={21} color={colors.foreground} />
        </Button>
      </View>
      {actions && <View className="px-4 pb-3">{actions}</View>}
      {!workspace.online && (
        <View
          className="bg-secondary px-5 py-3"
          accessibilityLiveRegion="polite"
        >
          <Text className="text-sm">
            Disconnected. Loaded tasks remain readable. Reconnect to save
            changes or load files.
          </Text>
        </View>
      )}
      {auth.error && (
        <View className="px-5">
          <InlineError message={auth.error} retry={() => void auth.restore()} />
        </View>
      )}
      {workspace.error && (
        <View className="px-5">
          <InlineError
            message={workspace.error}
            retry={() => void workspace.refresh()}
          />
        </View>
      )}
      {workspace.failures.map((failure) => (
        <View className="px-5" key={failure.id}>
          <InlineError
            message={failure.message + ' Your other changes were kept.'}
            retry={() => void workspace.retry(failure)}
          />
        </View>
      ))}
      <View className="min-h-0 flex-1">{children}</View>
      {workspace.pending > 0 && (
        <View
          className="absolute bottom-4 left-5 rounded-xl bg-secondary px-4 py-3"
          accessibilityLiveRegion="polite"
        >
          <Text className="text-sm">
            Saving{' '}
            {workspace.pending > 1
              ? `${workspace.pending} changes…`
              : 'change…'}
          </Text>
        </View>
      )}
      {capture && (
        <Button
          className="absolute bottom-5 right-5 size-14 rounded-full"
          disabled={!workspace.online}
          accessibilityLabel="Add task"
          onPress={() =>
            router.push({
              pathname: '/task/[id]',
              params: {
                id: 'new',
                ...(date ? { date } : {}),
                ...(projectId ? { projectId } : {}),
              },
            })
          }
        >
          <Plus size={25} color={colors['primary-foreground']} />
        </Button>
      )}
    </SafeAreaView>
  );
}
