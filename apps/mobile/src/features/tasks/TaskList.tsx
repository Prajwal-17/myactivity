import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import DraggableFlatList, {
  type RenderItemParams,
} from 'react-native-draggable-flatlist';
import {
  ChevronDown,
  ChevronRight,
  GripVertical,
  Paperclip,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import type { Task, TaskSubtask } from '@todo/domain';
import { reorderVisibleTasks } from '@todo/domain/task-order';
import {
  compactCompletionTime,
  formatTime,
  taskDateLabel,
} from '@todo/domain/dates';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/providers/ThemeProvider';
import { useWorkspace } from '@/providers/WorkspaceProvider';
import { toggleTask } from './task-actions';
import { TaskTitle } from './TaskTitle';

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
  function render({ item, drag, isActive, getIndex }: RenderItemParams<Task>) {
    const index = getIndex() ?? 0;
    const project = workspace.projects.find(
      (project) => project.id === item.projectId,
    );
    const header =
      grouped && (index === 0 || rows[index - 1]?.projectId !== item.projectId);
    return (
      <View style={{ opacity: isActive ? 0.65 : 1 }}>
        {header && (
          <Text
            className="px-3 pb-1 pt-5 font-medium text-sm"
            style={{
              color: project
                ? colors[`project-${project.color}`]
                : colors['muted-foreground'],
            }}
          >
            {project ? '# ' + project.name : 'Someday'}
          </Text>
        )}
        <TaskRow
          task={item}
          drag={drag}
          hideDate={hideDate}
          hideProject={grouped}
          hideCompleted={hideCompleted}
          onUndo={onUndo}
        />
      </View>
    );
  }
  return (
    <DraggableFlatList
      containerStyle={{ flex: 1 }}
      style={{ flex: 1 }}
      data={rows}
      keyExtractor={(task) => task.id}
      renderItem={render}
      activationDistance={10}
      contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 96 }}
      onDragBegin={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
          () => {},
        );
      }}
      onDragEnd={({ from, to }) => {
        if (from === to) return;
        const active = rows[from];
        const over = rows[to];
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
      ListEmptyComponent={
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
      }
      onRefresh={() => void workspace.refresh()}
      refreshing={workspace.loading}
      keyboardShouldPersistTaps="handled"
    />
  );
}
function TaskRow({
  task,
  drag,
  hideProject,
  hideDate,
  hideCompleted,
  onUndo,
}: {
  task: Task;
  drag: () => void;
  hideProject: boolean;
  hideDate: boolean;
  hideCompleted: boolean;
  onUndo?: (action: () => void) => void;
}) {
  const workspace = useWorkspace();
  const { colors } = useTheme();
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const project = workspace.projects.find(
    (project) => project.id === task.projectId,
  );
  async function toggle(item: Task | TaskSubtask) {
    if (!workspace.online) return;
    const saved = await workspace.commit((previous) =>
      toggleTask(previous, item),
    );
    if (saved)
      onUndo?.(() => {
        void workspace.commit((previous) =>
          toggleTask(previous, { ...item, done: !item.done }),
        );
      });
  }
  const open = (id: string) =>
    router.push({ pathname: '/task/[id]', params: { id } });
  return (
    <View className="py-1">
      <View className="min-h-14 flex-row items-start">
        {task.subtasks.length > 0 ? (
          <Button
            variant="ghost"
            size="icon"
            accessibilityLabel={
              expanded ? 'Collapse subtasks' : 'Expand subtasks'
            }
            accessibilityState={{ expanded }}
            onPress={() => setExpanded(!expanded)}
          >
            {expanded ? (
              <ChevronDown size={17} color={colors['muted-foreground']} />
            ) : (
              <ChevronRight size={17} color={colors['muted-foreground']} />
            )}
          </Button>
        ) : (
          <View className="w-3" />
        )}
        <Checkbox
          checked={task.done}
          disabled={!workspace.online}
          accessibilityLabel={`Complete ${task.title}`}
          onCheckedChange={() => void toggle(task)}
        />
        <Pressable
          className="min-h-12 min-w-0 flex-1 justify-center gap-1 py-2 pr-1"
          accessibilityRole="button"
          accessibilityLabel={`Edit ${task.title}`}
          onPress={() => open(task.id)}
        >
          <TaskTitle title={task.title} done={task.done} />
          <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
            {task.done && task.completedAt && (
              <Text
                className="text-xs text-muted-foreground"
                accessibilityLabel={`Completed ${compactCompletionTime(task.completedAt)}`}
              >
                {compactCompletionTime(task.completedAt)}
              </Text>
            )}
            {!hideProject && project && (
              <Text
                className="text-xs"
                style={{ color: colors[`project-${project.color}`] }}
              >
                # {project.name}
              </Text>
            )}
            {task.date && !hideDate && (
              <Text className="text-xs text-muted-foreground">
                {taskDateLabel(task.date)}
                {task.time ? ' · ' + formatTime(task.time) : ''}
              </Text>
            )}
            {hideDate && task.time && (
              <Text className="text-xs text-muted-foreground">
                {formatTime(task.time)}
              </Text>
            )}
            {!!task.notes && (
              <Text className="text-xs text-muted-foreground">Notes</Text>
            )}
            {workspace.hasAttachments[task.id] && (
              <Paperclip
                size={12}
                color={colors['muted-foreground']}
                accessibilityLabel="Has attachments"
              />
            )}
          </View>
        </Pressable>
        <Pressable
          className="size-12 items-center justify-center"
          accessibilityRole="button"
          accessibilityLabel={`Reorder ${task.title}`}
          accessibilityHint="Hold and drag. Use the task editor for move up and down actions."
          disabled={!workspace.online}
          onLongPress={drag}
          delayLongPress={180}
        >
          <GripVertical size={17} color={colors['muted-foreground']} />
        </Pressable>
      </View>
      {expanded &&
        task.subtasks
          .filter((child) => !hideCompleted || !child.done)
          .map((child) => (
            <View className="ml-12 flex-row items-start" key={child.id}>
              <Checkbox
                checked={child.done}
                accessibilityLabel={`Complete ${child.title}`}
                disabled={!workspace.online}
                onCheckedChange={() => void toggle(child)}
              />
              <Pressable
                className="min-h-12 flex-1 justify-center py-2 pr-4"
                accessibilityRole="button"
                accessibilityLabel={`Edit ${child.title}`}
                onPress={() => open(child.id)}
              >
                <TaskTitle title={child.title} done={child.done} />
                {child.done && child.completedAt && (
                  <Text
                    className="text-xs text-muted-foreground"
                    accessibilityLabel={`Completed ${compactCompletionTime(child.completedAt)}`}
                  >
                    {compactCompletionTime(child.completedAt)}
                  </Text>
                )}
              </Pressable>
            </View>
          ))}
    </View>
  );
}
