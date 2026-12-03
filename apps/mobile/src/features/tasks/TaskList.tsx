import { useMemo } from 'react';
import { View, RefreshControl, type ScrollView } from 'react-native';
import Animated, {
  useAnimatedRef,
  useReducedMotion,
} from 'react-native-reanimated';
import Sortable, {
  type SortableGridRenderItemInfo,
} from 'react-native-sortables';
import type { Task } from '@myactivity/shared/domain';
import { reorderVisibleTasks } from '@myactivity/shared/domain/task-order';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/providers/ThemeProvider';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useWorkspaceInsets } from '@/navigation/use-workspace-insets';
import { TaskRow } from './TaskRow';

export function TaskList({
  tasks,
  grouped = false,
  hideCompleted = false,
  hideDate = false,
  onUndo,
  emptyTitle = 'No tasks yet',
  emptyMessage = 'Use Add task to capture something for later.',
}: {
  tasks: Task[];
  grouped?: boolean;
  hideCompleted?: boolean;
  hideDate?: boolean;
  onUndo?: (action: () => void) => void;
  emptyTitle?: string;
  emptyMessage?: string;
}) {
  const workspace = useWorkspace();
  const { colors } = useTheme();
  const { bottomInset } = useWorkspaceInsets();
  const scrollRef = useAnimatedRef<ScrollView>();
  const reduced = useReducedMotion();
  const rows = useMemo(() => {
    const visible = tasks.filter((task) => !hideCompleted || !task.done);
    if (!grouped) return visible;
    const order = new Map(
      workspace.projects.map((project, i) => [project.id, i]),
    );
    return [...visible].sort(
      (a, b) =>
        (a.projectId ? (order.get(a.projectId) ?? Infinity) : -1) -
        (b.projectId ? (order.get(b.projectId) ?? Infinity) : -1),
    );
  }, [tasks, hideCompleted, grouped, workspace.projects]);
  function render({ item, index }: SortableGridRenderItemInfo<Task>) {
    const project = workspace.projects.find(
      (project) => project.id === item.projectId,
    );
    const header =
      grouped && (index === 0 || rows[index - 1]?.projectId !== item.projectId);
    return (
      <View>
        {header && (
          <Text
            className="px-3 pb-1 pt-5 font-medium text-sm"
            style={{
              color: project
                ? colors[`project-${project.color}`]
                : colors['muted-foreground'],
            }}
          >
            {project ? '# ' + project.name : 'No project'}
          </Text>
        )}
        <TaskRow
          task={item}
          hideDate={hideDate}
          hideProject={grouped}
          hideCompleted={hideCompleted}
          onUndo={onUndo}
        />
      </View>
    );
  }
  return (
    <Animated.ScrollView
      ref={scrollRef}
      style={{ flex: 1 }}
      contentContainerStyle={{
        paddingHorizontal: 12,
        paddingBottom: bottomInset + 96,
      }}
      scrollIndicatorInsets={{ bottom: bottomInset }}
      refreshControl={
        <RefreshControl
          refreshing={workspace.loading}
          onRefresh={() => void workspace.refresh()}
        />
      }
      keyboardShouldPersistTaps="handled"
    >
      <Sortable.Grid
        data={rows}
        keyExtractor={(task) => task.id}
        renderItem={render}
        columns={1}
        customHandle
        sortEnabled={workspace.ready}
        scrollableRef={scrollRef}
        dragActivationDelay={250}
        activeItemScale={1}
        activeItemOpacity={0.65}
        activeItemShadowOpacity={0}
        inactiveItemOpacity={1}
        itemEntering={null}
        itemExiting={null}
        activationAnimationDuration={reduced ? 0 : 140}
        dropAnimationDuration={reduced ? 0 : 200}
        hapticsEnabled
        onDragEnd={({ fromIndex: from, toIndex: to }) => {
          if (from === to) return;
          const active = rows[from];
          const over = rows[to];
          if (!active || !over) return;
          void workspace.commit(
            (previous) => ({
              ...previous,
              tasks: reorderVisibleTasks(
                previous.tasks,
                rows.map((task) => task.id),
                active.id,
                over.id,
              ).map((task) =>
                grouped && task.id === active.id
                  ? { ...task, projectId: over.projectId }
                  : task,
              ),
            }),
            active.id,
          );
        }}
      />
      {rows.length === 0 && (
        <View className="gap-2 px-4 py-10">
          <Text className="font-medium">
            {hideCompleted && tasks.length ? 'All caught up' : emptyTitle}
          </Text>
          <Text className="text-muted-foreground">
            {hideCompleted && tasks.length
              ? 'Completed tasks are hidden. Change page options to show them.'
              : emptyMessage}
          </Text>
        </View>
      )}
    </Animated.ScrollView>
  );
}
