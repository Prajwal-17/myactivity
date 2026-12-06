import { useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { X } from 'lucide-react-native';
import type { Task, TaskSubtask } from '@myactivity/shared/domain';
import {
  moveTaskHierarchy,
  type HierarchySource,
  type HierarchyTarget,
} from '@myactivity/shared/domain/task-hierarchy';
import { Button } from '@/components/ui/button';
import { NativeMenu } from '@/components/ui/native-menu';
import { SafeAreaView } from '@/components/ui/safe-area';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/providers/ThemeProvider';
import { useWorkspace } from '@/features/workspace/workspace-context';

export function TaskHierarchyActions({
  parent,
  child,
  open,
  onClose,
}: {
  parent: Task;
  child?: TaskSubtask;
  open?: boolean;
  onClose?: () => void;
}) {
  const workspace = useWorkspace();
  const { colors } = useTheme();
  const [choosing, setChoosing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const source: HierarchySource = child
    ? { kind: 'subtask', taskId: parent.id, subtaskId: child.id }
    : { kind: 'task', taskId: parent.id };
  async function move(target: HierarchyTarget) {
    setChoosing(false);
    onClose?.();
    let invalid = false;
    const saved = await workspace.commit((previous) => {
      const tasks = moveTaskHierarchy(previous.tasks, source, target);
      if (!tasks) {
        invalid = true;
        return previous;
      }
      return { ...previous, tasks };
    }, child?.id ?? parent.id);
    if (invalid)
      setError(
        'Could not move this item. Check the destination and subtask limit.',
      );
    else if (!saved) setError('Could not move this item. Try again.');
    else setError(null);
  }
  const index = child
    ? parent.subtasks.findIndex((item) => item.id === child.id)
    : -1;
  function action(id: string) {
    if (id === 'move') {
      setChoosing(true);
      return;
    }
    if (id === 'promote') {
      void move({ kind: 'task', taskId: parent.id, placement: 'after' });
      return;
    }
    const sibling = parent.subtasks[index + (id === 'up' ? -1 : 1)];
    if (sibling)
      void move({
        kind: 'subtask',
        taskId: parent.id,
        subtaskId: sibling.id,
        placement: id === 'up' ? 'before' : 'after',
      });
  }
  const candidates = workspace.tasks.filter(
    (task) => task.id !== parent.id && !task.done,
  );
  return (
    <>
      {child && (
        <NativeMenu
          label={`Actions for ${child.title}`}
          actions={[
            {
              id: 'up',
              title: 'Move up',
              icon: 'up',
              attributes: { disabled: index <= 0 || !workspace.ready },
            },
            {
              id: 'down',
              title: 'Move down',
              icon: 'down',
              attributes: {
                disabled:
                  index < 0 ||
                  index >= parent.subtasks.length - 1 ||
                  !workspace.ready,
              },
            },
            {
              id: 'move',
              title: 'Move to another task…',
              attributes: { disabled: !workspace.ready },
            },
            {
              id: 'promote',
              title: 'Make standalone task',
              icon: 'standalone',
              attributes: { disabled: !workspace.ready },
            },
          ]}
          onAction={action}
        />
      )}
      {error && (
        <Text accessibilityRole="alert" className="text-xs text-destructive">
          {error}
        </Text>
      )}
      <Modal
        visible={choosing || !!open}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          setChoosing(false);
          onClose?.();
        }}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
          <View className="flex-row items-center justify-between px-5 py-2">
            <Text role="heading" className="font-semibold text-lg">
              Move into task
            </Text>
            <Button
              variant="ghost"
              size="icon"
              accessibilityLabel="Close"
              onPress={() => {
                setChoosing(false);
                onClose?.();
              }}
            >
              <X size={20} color={colors.foreground} />
            </Button>
          </View>
          <ScrollView
            showsVerticalScrollIndicator={false}
            showsHorizontalScrollIndicator={false}
          >
            {candidates.map((task) => (
              <Pressable
                key={task.id}
                accessibilityRole="button"
                className="min-h-12 justify-center px-5"
                style={({ pressed }) => ({
                  backgroundColor: pressed ? colors.accent : 'transparent',
                })}
                onPress={() =>
                  void move({
                    kind: 'task',
                    taskId: task.id,
                    placement: 'inside',
                  })
                }
              >
                <Text>{task.title}</Text>
              </Pressable>
            ))}
            {!candidates.length && (
              <Text className="px-5 py-6 text-muted-foreground">
                No other open tasks available.
              </Text>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
