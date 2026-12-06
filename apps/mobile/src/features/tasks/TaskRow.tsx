import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import Sortable from 'react-native-sortables';
import { ChevronRight, Plus } from 'lucide-react-native';
import Animated, {
  cubicBezier,
  useReducedMotion,
} from 'react-native-reanimated';
import { motion } from '@myactivity/shared/design-tokens';
import type { Task, TaskSubtask } from '@myactivity/shared/domain';
import { compactCompletionTime } from '@myactivity/shared/domain/dates';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/providers/ThemeProvider';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { editTask, findTask, toggleTask } from './task-actions';
import { TaskTitle } from './TaskTitle';
import { SubtaskComposer } from './SubtaskComposer';
import { TaskMetadata } from './TaskMetadata';
import { TaskActions } from './TaskActions';
import { TaskHierarchyActions } from './TaskHierarchyActions';
import { TaskEditor } from './editor/TaskEditor';
import { useTaskComposer } from './editor/task-composer-context';
import { SelectableTaskRow } from './SelectableTaskRow';
import { useTaskSelection } from './task-selection';

export function TaskRow({
  task,
  hideProject,
  hideDate,
  hideCompleted,
  onUndo,
  onReorder,
  onExpandedChange,
  expanded: controlledExpanded,
  history = false,
  hideRowActions = false,
}: {
  task: Task;
  hideProject: boolean;
  hideDate: boolean;
  hideCompleted: boolean;
  onUndo?: (action: () => void) => void;
  onReorder?: (direction: -1 | 1) => void;
  onExpandedChange?: (expanded: boolean) => void;
  expanded?: boolean;
  history?: boolean;
  hideRowActions?: boolean;
}) {
  const workspace = useWorkspace();
  const { active: selecting, toggle: toggleSelection } = useTaskSelection();
  const { colors } = useTheme();
  const router = useRouter();
  const composer = useTaskComposer();
  const setSubtaskDirty = composer?.setSubtaskDirty;
  const onSubtaskDirtyChange = useCallback(
    (dirty: boolean) => setSubtaskDirty?.(task.id, dirty),
    [setSubtaskDirty, task.id],
  );
  const reduced = useReducedMotion();
  const [localExpanded, setLocalExpanded] = useState(false);
  const expanded = controlledExpanded ?? localExpanded;
  const setExpanded = (value: boolean) => {
    setLocalExpanded(value);
    onExpandedChange?.(value);
  };
  const [adding, setAdding] = useState(false);
  const [nesting, setNesting] = useState(false);
  async function toggle(item: Task | TaskSubtask) {
    if (!workspace.ready) return;
    const saved = await workspace.commit((previous) =>
      toggleTask(previous, item),
    );
    if (saved)
      onUndo?.(() => {
        void workspace.commit((previous) =>
          editTask(previous, item.id, {
            done: item.done,
            completedAt: item.completedAt ?? null,
          }),
        );
      });
  }
  const open = (id: string) => {
    if (composer) composer.open(id);
    else router.push({ pathname: '/task/[id]', params: { id } });
  };
  const swipeEnabled =
    workspace.ready && !composer?.activeId && !adding && !nesting;
  const selectFromAccessibility = (id: string) => ({
    accessibilityActions: swipeEnabled
      ? [{ name: 'select', label: 'Select task' }]
      : [],
    onAccessibilityAction: ({
      nativeEvent,
    }: {
      nativeEvent: { actionName: string };
    }) => {
      if (
        nativeEvent.actionName === 'select' &&
        swipeEnabled &&
        !composer?.hasSubtaskDraft()
      )
        toggleSelection(id);
    },
  });
  const title = (
    <Pressable
      className="min-h-12 min-w-0 flex-1 justify-center gap-0.5 py-1.5 pr-1"
      accessibilityRole="button"
      disabled={selecting}
      accessibilityLabel={`Edit ${task.title}`}
      {...selectFromAccessibility(task.id)}
      onPress={() => open(task.id)}
    >
      <TaskTitle
        title={task.title}
        done={task.done}
        linksEnabled={!selecting}
      />
      <TaskMetadata task={task} hideProject={hideProject} hideDate={hideDate} />
    </Pressable>
  );
  if (composer?.activeId === task.id) {
    return (
      <TaskEditor existing={task} onClose={() => composer.dismiss(task.id)} />
    );
  }
  return (
    <View>
      <SelectableTaskRow id={task.id} title={task.title} enabled={swipeEnabled}>
        <Checkbox
          checked={task.done}
          disabled={!workspace.ready || selecting}
          accessibilityLabel={`${task.done ? 'Reopen' : 'Complete'} ${task.title}`}
          indicatorClassName={
            history && task.done ? 'bg-logbook-completion' : undefined
          }
          onCheckedChange={() => void toggle(task)}
        />
        {history || selecting || composer?.activeId ? (
          <View style={{ flex: 1, minWidth: 0 }}>{title}</View>
        ) : (
          <Sortable.Handle
            style={{ flex: 1, minWidth: 0 }}
            mode={workspace.ready && !selecting ? 'draggable' : 'non-draggable'}
          >
            {title}
          </Sortable.Handle>
        )}
        {!selecting && task.subtasks.length > 0 && (
          <Button
            variant="ghost"
            className="min-w-12 gap-1 px-2"
            aria-expanded={expanded}
            accessibilityLabel={
              (expanded ? 'Collapse' : 'Expand') + ' subtasks for ' + task.title
            }
            accessibilityState={{ expanded }}
            onPress={() => {
              setExpanded(!expanded);
            }}
          >
            <Text className="text-xs text-muted-foreground">
              {task.subtasks.length}
            </Text>
            <Animated.View
              style={{
                transform: [{ rotate: expanded ? '90deg' : '0deg' }],
                transitionProperty: 'transform',
                transitionDuration: reduced ? 0 : motion.feedback,
                transitionTimingFunction: cubicBezier(...motion.easeOut),
              }}
            >
              <ChevronRight size={15} color={colors['muted-foreground']} />
            </Animated.View>
          </Button>
        )}
        {!selecting && !hideRowActions && (
          <TaskActions
            onStartSelection={
              swipeEnabled
                ? () => {
                    if (!composer?.hasSubtaskDraft()) toggleSelection(task.id);
                  }
                : undefined
            }
            tasks={[task]}
            onUndo={onUndo}
            onReorder={onReorder}
            onNest={history ? undefined : () => setNesting(true)}
            onAddSubtask={
              history
                ? undefined
                : () => {
                    setExpanded(true);
                    setAdding(true);
                  }
            }
            label={`Actions for ${task.title}`}
          />
        )}
      </SelectableTaskRow>
      <TaskHierarchyActions
        parent={task}
        open={nesting}
        onClose={() => setNesting(false)}
      />
      {expanded &&
        task.subtasks
          .filter((child) => !hideCompleted || !child.done)
          .map((child) =>
            composer?.activeId === child.id ? (
              <View className="ml-6" key={child.id}>
                <TaskEditor
                  existing={findTask(workspace, child.id)}
                  onClose={() => composer.dismiss(child.id)}
                />
              </View>
            ) : (
              <View className="ml-6" key={child.id}>
                <SelectableTaskRow
                  id={child.id}
                  title={child.title}
                  enabled={swipeEnabled}
                >
                  <Checkbox
                    checked={child.done}
                    accessibilityLabel={`${child.done ? 'Reopen' : 'Complete'} ${child.title}`}
                    indicatorClassName={
                      history && child.done
                        ? 'bg-logbook-completion'
                        : undefined
                    }
                    disabled={!workspace.ready || selecting}
                    onCheckedChange={() => void toggle(child)}
                  />
                  <Pressable
                    className="min-h-12 min-w-0 flex-1 justify-center py-2 pr-4"
                    accessibilityRole="button"
                    disabled={selecting}
                    accessibilityLabel={`Edit ${child.title}`}
                    {...selectFromAccessibility(child.id)}
                    onPress={() => open(child.id)}
                  >
                    <TaskTitle
                      title={child.title}
                      done={child.done}
                      linksEnabled={!selecting}
                    />
                    {child.done && child.completedAt && (
                      <Text
                        className="text-xs text-muted-foreground"
                        accessibilityLabel={`Completed ${compactCompletionTime(child.completedAt)}`}
                      >
                        {compactCompletionTime(child.completedAt)}
                      </Text>
                    )}
                  </Pressable>
                  {!selecting && !hideRowActions && (
                    <TaskHierarchyActions parent={task} child={child} />
                  )}
                </SelectableTaskRow>
              </View>
            ),
          )}
      {expanded && !selecting && (
        <View className="ml-6">
          {adding ? (
            <SubtaskComposer
              parentId={task.id}
              parentTitle={task.title}
              onClose={() => setAdding(false)}
              onDirtyChange={onSubtaskDirtyChange}
            />
          ) : (
            <Button
              variant="ghost"
              className="self-start gap-2 px-3"
              disabled={!workspace.ready}
              accessibilityLabel={'Add subtask for ' + task.title}
              onPress={() => setAdding(true)}
            >
              <Plus size={15} color={colors['muted-foreground']} />
              <Text className="text-sm text-muted-foreground">Add subtask</Text>
            </Button>
          )}
        </View>
      )}
    </View>
  );
}
