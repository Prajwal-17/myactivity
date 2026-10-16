import { useState } from 'react';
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
import { toggleTask } from './task-actions';
import { TaskTitle } from './TaskTitle';
import { SubtaskComposer } from './SubtaskComposer';
import { TaskMetadata } from './TaskMetadata';

export function TaskRow({
  task,
  hideProject,
  hideDate,
  hideCompleted,
  onUndo,
}: {
  task: Task;
  hideProject: boolean;
  hideDate: boolean;
  hideCompleted: boolean;
  onUndo?: (action: () => void) => void;
}) {
  const workspace = useWorkspace();
  const { colors } = useTheme();
  const router = useRouter();
  const reduced = useReducedMotion();
  const [expanded, setExpanded] = useState(false);
  const [adding, setAdding] = useState(false);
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
    <View className="py-0.5">
      <View className="min-h-12 flex-row items-start">
        <Checkbox
          checked={task.done}
          disabled={!workspace.online}
          accessibilityLabel={`Complete ${task.title}`}
          onCheckedChange={() => void toggle(task)}
        />
        <Sortable.Handle
          style={{ flex: 1, minWidth: 0 }}
          mode={workspace.online ? 'draggable' : 'non-draggable'}
        >
          <Pressable
            className="min-h-12 min-w-0 flex-1 justify-center gap-1 py-2 pr-1"
            accessibilityRole="button"
            accessibilityLabel={`Edit ${task.title}`}
            onPress={() => open(task.id)}
            accessibilityHint="Hold to reorder."
          >
            <TaskTitle title={task.title} done={task.done} />
            <TaskMetadata
              task={task}
              hideProject={hideProject}
              hideDate={hideDate}
            />
          </Pressable>
        </Sortable.Handle>
        {task.subtasks.length > 0 && (
          <Button
            variant="ghost"
            className="min-w-12 gap-1 px-2"
            aria-expanded={expanded}
            accessibilityLabel={
              (expanded ? 'Collapse' : 'Expand') + ' subtasks for ' + task.title
            }
            accessibilityState={{ expanded }}
            onPress={() => setExpanded(!expanded)}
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
        {!task.subtasks.length && !adding && (
          <Button
            variant="ghost"
            size="icon"
            accessibilityLabel={'Add subtask for ' + task.title}
            disabled={!workspace.online}
            onPress={() => {
              setExpanded(true);
              setAdding(true);
            }}
          >
            <Plus size={16} color={colors['muted-foreground']} />
          </Button>
        )}
      </View>
      {expanded &&
        task.subtasks
          .filter((child) => !hideCompleted || !child.done)
          .map((child) => (
            <View className="ml-6 flex-row items-start" key={child.id}>
              <Checkbox
                checked={child.done}
                accessibilityLabel={`Complete ${child.title}`}
                disabled={!workspace.online}
                onCheckedChange={() => void toggle(child)}
              />
              <Pressable
                className="min-h-12 min-w-0 flex-1 justify-center py-2 pr-4"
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
      {expanded && (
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
              disabled={!workspace.online}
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
