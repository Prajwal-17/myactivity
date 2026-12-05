import { useMemo, useState } from 'react';
import { View, RefreshControl, type ScrollView } from 'react-native';
import Animated, {
  useAnimatedRef,
  useReducedMotion,
} from 'react-native-reanimated';
import Sortable, {
  type SortableGridRenderItemInfo,
} from 'react-native-sortables';
import type { Task } from '@myactivity/shared/domain';
import { taskDateLabel } from '@myactivity/shared/domain/dates';
import { Button } from '@/components/ui/button';
import { TaskActions } from './TaskActions';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/providers/ThemeProvider';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useWorkspaceInsets } from '@/navigation/use-workspace-insets';
import { TaskRow } from './TaskRow';
import { findTask, reorderTaskRows } from './task-actions';

export function TaskList({
  tasks,
  grouped = false,
  dateGrouped = false,
  hideCompleted = false,
  hideDate = false,
  onUndo,
  emptyTitle = 'No tasks yet',
  emptyMessage = 'Use Add task to capture something for later.',
}: {
  tasks: Task[];
  grouped?: boolean;
  dateGrouped?: boolean;
  hideCompleted?: boolean;
  hideDate?: boolean;
  onUndo?: (action: () => void) => void;
  emptyTitle?: string;
  emptyMessage?: string;
}) {
  const workspace = useWorkspace();
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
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
  const visibleIds = rows.flatMap((task) => [
    task.id,
    ...(expanded.has(task.id)
      ? task.subtasks
          .filter((child) => !hideCompleted || !child.done)
          .map((child) => child.id)
      : []),
  ]);
  const visibleSelection = visibleIds
    .filter((id) => selected.has(id))
    .flatMap((id) => findTask(workspace, id) ?? []);
  function toggleSelection(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function reorder(from: number, to: number) {
    if (from === to || to < 0 || to >= rows.length) return;
    const active = rows[from];
    const over = rows[to];
    if (!active || !over) return;
    void workspace.commit(
      (previous) => ({
        ...previous,
        tasks: reorderTaskRows(
          previous.tasks,
          rows.map((task) => task.id),
          active.id,
          over.id,
          grouped ? 'project' : dateGrouped ? 'date' : null,
        ),
      }),
      active.id,
    );
  }
  function render({ item, index }: SortableGridRenderItemInfo<Task>) {
    const project = workspace.projects.find(
      (project) => project.id === item.projectId,
    );
    const header =
      grouped && (index === 0 || rows[index - 1]?.projectId !== item.projectId);
    return (
      <View>
        {dateGrouped &&
          item.date &&
          (index === 0 || rows[index - 1]?.date !== item.date) && (
            <Text role="heading" className="px-3 pb-1 pt-5 font-medium text-sm">
              {taskDateLabel(item.date)}
            </Text>
          )}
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
          selecting={selecting}
          selected={selected.has(item.id)}
          onSelect={() => toggleSelection(item.id)}
          onSelectId={toggleSelection}
          selectedIds={selected}
          onExpandedChange={(open) =>
            setExpanded((current) => {
              const next = new Set(current);
              if (open) next.add(item.id);
              else next.delete(item.id);
              return next;
            })
          }
          onReorder={(direction) => reorder(index, index + direction)}
        />
      </View>
    );
  }
  return (
    <View style={{ flex: 1 }}>
      <View className="min-h-12 flex-row items-center justify-end px-3">
        {selecting ? (
          <>
            <Text className="flex-1 text-sm font-medium">
              {visibleSelection.length} selected
            </Text>
            <TaskActions
              tasks={visibleSelection}
              onUndo={onUndo}
              onSelectAll={() => setSelected(new Set(visibleIds))}
              onClear={() => {
                setSelected(new Set());
                setSelecting(false);
              }}
            />
            <Button
              variant="ghost"
              onPress={() => {
                setSelecting(false);
                setSelected(new Set());
              }}
            >
              <Text>Done</Text>
            </Button>
          </>
        ) : (
          <Button
            variant="ghost"
            disabled={!rows.length}
            onPress={() => setSelecting(true)}
          >
            <Text>Select</Text>
          </Button>
        )}
      </View>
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
          sortEnabled={workspace.ready && !selecting}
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
          onDragEnd={({ fromIndex: from, toIndex: to }) => reorder(from, to)}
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
    </View>
  );
}
