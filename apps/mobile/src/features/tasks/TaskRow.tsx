import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import Sortable from 'react-native-sortables';
import { ChevronRight, GripVertical, Plus } from 'lucide-react-native';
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
import { editTask, toggleTask } from './task-actions';
import { TaskTitle } from './TaskTitle';
import { SubtaskComposer } from './SubtaskComposer';
import { TaskMetadata } from './TaskMetadata';
import { TaskActions } from './TaskActions';
import { TaskHierarchyActions } from './TaskHierarchyActions';

export function TaskRow({
  task,
  hideProject,
  hideDate,
  hideCompleted,
  onUndo,
  selecting = false,
  selected = false,
  onSelect,
  onReorder,
  selectedIds,
  onSelectId,
  onExpandedChange,
  history = false,
}: {
  task: Task;
  hideProject: boolean;
  hideDate: boolean;
  hideCompleted: boolean;
  onUndo?: (action: () => void) => void;
  selecting?: boolean;
  selected?: boolean;
  onSelect?: () => void;
  onReorder?: (direction: -1 | 1) => void;
  selectedIds?: ReadonlySet<string>;
  onSelectId?: (id: string) => void;
  onExpandedChange?: (expanded: boolean) => void;
  history?: boolean;
}) {
  const workspace = useWorkspace();
  const { colors } = useTheme();
  const router = useRouter();
  const reduced = useReducedMotion();
  const [expanded, setExpanded] = useState(false);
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
  const open = (id: string) =>
    router.push({ pathname: '/task/[id]', params: { id } });
  return (
    <View className="py-0.5">
      <View
        className="min-h-12 flex-row items-start"
        style={{
          backgroundColor: selected ? colors['selection-soft'] : 'transparent',
        }}
      >
        <Checkbox
          checked={selecting ? selected : task.done}
          disabled={!workspace.ready}
          accessibilityLabel={`${selecting ? 'Select' : task.done ? 'Reopen' : 'Complete'} ${task.title}`}
          indicatorClassName={
            selecting
              ? 'bg-primary'
              : history && task.done
                ? 'bg-project-blue'
                : undefined
          }
          uncheckedClassName={selecting ? 'border-input' : undefined}
          iconClassName={selecting ? 'text-primary-foreground' : undefined}
          onCheckedChange={() => (selecting ? onSelect?.() : void toggle(task))}
        />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Pressable
            className="min-h-12 min-w-0 flex-1 justify-center gap-1 py-2 pr-1"
            accessibilityRole="button"
            accessibilityLabel={`${selecting ? 'Select' : 'Edit'} ${task.title}`}
            onPress={() => (selecting ? onSelect?.() : open(task.id))}
          >
            <TaskTitle title={task.title} done={task.done} />
            <TaskMetadata
              task={task}
              hideProject={hideProject}
              hideDate={hideDate}
            />
          </Pressable>
        </View>
        {task.subtasks.length > 0 && (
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
              onExpandedChange?.(!expanded);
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
        {!selecting && (
          <TaskActions
            tasks={[task]}
            onUndo={onUndo}
            onReorder={onReorder}
            onNest={history ? undefined : () => setNesting(true)}
            onAddSubtask={
              history
                ? undefined
                : () => {
                    setExpanded(true);
                    onExpandedChange?.(true);
                    setAdding(true);
                  }
            }
            label={`Actions for ${task.title}`}
          />
        )}
        {!selecting && !history && (
          <Sortable.Handle
            mode={workspace.ready ? 'draggable' : 'non-draggable'}
          >
            <View
              className="h-12 w-12 items-center justify-center"
              accessibilityLabel={`Hold to reorder ${task.title}`}
            >
              <GripVertical size={16} color={colors['muted-foreground']} />
            </View>
          </Sortable.Handle>
        )}
      </View>
      <TaskHierarchyActions
        parent={task}
        open={nesting}
        onClose={() => setNesting(false)}
      />
      {expanded &&
        task.subtasks
          .filter((child) => !hideCompleted || !child.done)
          .map((child) => (
            <View className="ml-6 flex-row items-start" key={child.id}>
              <Checkbox
                checked={selecting ? !!selectedIds?.has(child.id) : child.done}
                accessibilityLabel={`${selecting ? 'Select' : child.done ? 'Reopen' : 'Complete'} ${child.title}`}
                indicatorClassName={
                  selecting
                    ? 'bg-primary'
                    : history && child.done
                      ? 'bg-project-blue'
                      : undefined
                }
                uncheckedClassName={selecting ? 'border-input' : undefined}
                iconClassName={
                  selecting ? 'text-primary-foreground' : undefined
                }
                disabled={!workspace.ready}
                onCheckedChange={() =>
                  selecting ? onSelectId?.(child.id) : void toggle(child)
                }
              />
              <Pressable
                className="min-h-12 min-w-0 flex-1 justify-center py-2 pr-4"
                accessibilityRole="button"
                accessibilityLabel={`${selecting ? 'Select' : 'Edit'} ${child.title}`}
                onPress={() =>
                  selecting ? onSelectId?.(child.id) : open(child.id)
                }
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
              {!selecting && (
                <TaskHierarchyActions parent={task} child={child} />
              )}
            </View>
          ))}
      {expanded && !selecting && (
        <View className="ml-6">
          {adding ? (
            <SubtaskComposer
              parentId={task.id}
              parentTitle={task.title}
              onClose={() => setAdding(false)}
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
