import { useRef } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Task } from '@myactivity/shared/domain';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/providers/ThemeProvider';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { findTask } from './task-actions';
import { TaskEditor } from './editor/TaskEditor';
import { useWorkspaceBack } from '@/navigation/use-workspace-back';

export function TaskEditorScreen() {
  const { id, date, projectId, parentId, list, sectionId } =
    useLocalSearchParams<{
      id: string;
      date?: string;
      projectId?: string;
      parentId?: string;
      list?: 'inbox' | 'anytime' | 'someday';
      sectionId?: string;
    }>();
  const workspace = useWorkspace();
  const cached = useRef<{ id: string; task: Task } | null>(null);
  const currentTask = id === 'new' ? undefined : findTask(workspace, id);
  if (currentTask && cached.current?.id !== id)
    cached.current = { id, task: currentTask };
  if (!workspace.ready) return <ComposerStatus loading />;
  const existing =
    id === 'new'
      ? undefined
      : cached.current?.id === id
        ? cached.current.task
        : undefined;
  if (id !== 'new' && !existing) return <ComposerStatus />;
  return (
    <TaskEditor
      key={id}
      existing={existing}
      date={date}
      projectId={projectId}
      parentId={parentId}
      list={list}
      sectionId={sectionId}
    />
  );
}

function ComposerStatus({ loading = false }: { loading?: boolean }) {
  const router = useRouter();
  useWorkspaceBack();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/today');
  };
  return (
    <View style={{ flex: 1, justifyContent: 'flex-end' }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close task composer"
        onPress={close}
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: 0,
          right: 0,
          backgroundColor: '#00000080',
        }}
      />
      <View
        style={{
          backgroundColor: colors.card,
          borderRadius: 20,
          width: '100%',
          maxWidth: 560,
          alignSelf: 'center',
          marginBottom: Math.max(insets.bottom, 12),
        }}
        className="gap-3 p-5"
      >
        <View
          className="flex-row items-center gap-2"
          accessibilityLiveRegion="polite"
        >
          {loading && <ActivityIndicator color={colors['muted-foreground']} />}
          <Text className="font-semibold">
            {loading ? 'Loading task' : 'Task unavailable'}
          </Text>
        </View>
        {!loading && (
          <Text className="text-sm text-muted-foreground">
            It may have been removed. Go back and refresh your workspace.
          </Text>
        )}
        <Button variant="secondary" className="self-end" onPress={close}>
          <Text>Close</Text>
        </Button>
      </View>
    </View>
  );
}
