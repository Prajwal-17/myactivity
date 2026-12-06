import { useCallback, type ReactNode } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import type { UndatedTaskList } from '@myactivity/shared/domain/task-lists';
import { BackHandler, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Stack, useFocusEffect, useRouter, useSegments } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { HeaderIconButton } from './ui/HeaderIconButton';
import { ScrollingWorkspaceHeader } from './ScrollingWorkspaceHeader';
import { useTaskSelection } from '@/features/tasks/task-selection';
import { Button } from './ui/button';
import { QuickTaskButton } from './QuickTaskButton';
import { WorkspaceRefreshNotice } from './WorkspaceRefreshNotice';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useAuth } from '@/features/auth/auth-context';
import { useTheme } from '@/providers/ThemeProvider';
import { SafeAreaView } from './ui/safe-area';
import { Text } from './ui/text';
import { InlineError, Status } from './ui/feedback';
import { useWorkspaceBack } from '@/navigation/use-workspace-back';
import { TaskComposerProvider } from '@/features/tasks/editor/task-composer-context';
import {
  useWorkspaceInsets,
  workspaceColumnWidth,
} from '@/navigation/use-workspace-insets';

export function WorkspaceScreen({
  title,
  titleIcon,
  children,
  actions,
  date,
  projectId,
  sectionId,
  list,
  capture = true,
  resourceName = 'tasks',
  hideBack = false,
  titleAlign,
  headerScrollY,
}: {
  title: string;
  titleIcon?: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  date?: string;
  projectId?: string;
  sectionId?: string;
  list?: UndatedTaskList;
  capture?: boolean;
  resourceName?: string;
  hideBack?: boolean;
  titleAlign?: 'left' | 'center';
  headerScrollY?: SharedValue<number>;
}) {
  const workspace = useWorkspace();
  const auth = useAuth();
  const router = useRouter();
  const segments: readonly string[] = useSegments();
  const { colors } = useTheme();
  const { bottomInset } = useWorkspaceInsets();
  const goBack = useWorkspaceBack();
  const { active: selecting, ids, clear } = useTaskSelection();
  useFocusEffect(useCallback(() => () => clear(), [clear]));
  useFocusEffect(
    useCallback(() => {
      if (!selecting) return;
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        clear();
        return true;
      });
      return () => back.remove();
    }, [selecting, clear]),
  );
  const centered = !!titleIcon || !!projectId;
  const tabRoot = segments[0] === '(tabs)' && segments.length === 2;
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
        ...(headerScrollY &&
          !selecting && {
            header: () => (
              <ScrollingWorkspaceHeader
                title={title}
                icon={titleIcon}
                actions={actions}
                scrollY={headerScrollY}
              />
            ),
          }),
        ...(centered && {
          headerTitleAlign: titleAlign ?? 'center',
          headerBackVisible: false,
          headerLeft: () =>
            hideBack ? (
              titleAlign === 'left' ? null : (
                <View style={{ width: 48 }} />
              )
            ) : (
              <HeaderIconButton
                icon={ChevronLeft}
                label="Go back"
                onPress={goBack}
              />
            ),
        }),
        ...(!centered &&
          !hideBack &&
          !tabRoot && {
            headerLeft: () => (
              <HeaderIconButton
                icon={ChevronLeft}
                label="Go back"
                onPress={goBack}
              />
            ),
          }),
        headerTitleStyle: { fontFamily: 'Inter_600SemiBold', fontSize: 18 },
        headerTitle: centered
          ? () => (
              <View
                className={`min-w-0 flex-row items-center gap-1.5 px-1 ${selecting || titleAlign === 'left' ? 'justify-start' : 'justify-center'}`}
              >
                {titleIcon}
                <Text
                  role="heading"
                  numberOfLines={1}
                  className="min-w-0 shrink font-semibold text-base tracking-tight"
                >
                  {title}
                </Text>
              </View>
            )
          : undefined,
        ...(selecting && {
          headerTitleAlign: 'left',
          headerLeft: () => null,
          headerBackVisible: false,
        }),
        headerRight: () => (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {selecting ? (
              <>
                <Text
                  accessibilityLiveRegion="polite"
                  className="text-sm text-muted-foreground"
                >
                  {ids.size} selected
                </Text>
                <Button
                  variant="ghost"
                  accessibilityLabel="Finish selecting tasks"
                  onPress={clear}
                >
                  <Text>Done</Text>
                </Button>
              </>
            ) : (
              actions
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
      <WorkspaceRefreshNotice resourceName={resourceName} />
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
        <TaskComposerProvider>{children}</TaskComposerProvider>
        {capture && !selecting && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: 24,
            }}
          >
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient
                  id="workspace-bottom-fade"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <Stop
                    offset="0"
                    stopColor={colors.background}
                    stopOpacity={0}
                  />
                  <Stop offset="1" stopColor={colors.background} />
                </LinearGradient>
              </Defs>
              <Rect
                width="100%"
                height="100%"
                fill="url(#workspace-bottom-fade)"
              />
            </Svg>
          </View>
        )}
        {!selecting && capture && (
          <View
            pointerEvents="box-none"
            className="absolute left-0 right-0 flex-row items-center justify-end gap-3 px-4"
            style={{ bottom: bottomInset + 8 }}
          >
            <QuickTaskButton onPress={add} />
          </View>
        )}
      </View>
      {!selecting && workspace.pending > 0 && (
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
