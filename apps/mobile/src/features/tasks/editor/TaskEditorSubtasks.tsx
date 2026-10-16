import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import type { Task } from '@myactivity/shared/domain';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Text } from '@/components/ui/text';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useTheme } from '@/providers/ThemeProvider';
import { SubtaskComposer } from '../SubtaskComposer';
import { toggleTask } from '../task-actions';

export function TaskEditorSubtasks({
  task,
  disabled,
  busy,
  formDirty,
  saving,
  onDirtyChange,
  onBusyChange,
}: {
  task: Task;
  disabled: boolean;
  busy: boolean;
  formDirty: boolean;
  saving: boolean;
  onDirtyChange: (dirty: boolean) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const [adding, setAdding] = useState(false);
  const workspace = useWorkspace();
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <View className="gap-1">
      <View className="flex-row items-center justify-between">
        <Text className="font-medium text-xs text-muted-foreground">
          Subtasks
        </Text>
      </View>
      {task.subtasks.map((child) => (
        <View key={child.id} className="flex-row items-start">
          <Checkbox
            checked={child.done}
            accessibilityLabel={'Complete ' + child.title}
            disabled={disabled}
            onCheckedChange={() =>
              void workspace.commit((previous) => toggleTask(previous, child))
            }
          />
          <Button
            variant="ghost"
            className="min-w-0 flex-1 justify-start px-0"
            disabled={busy || formDirty}
            onPress={() =>
              router.push({
                pathname: '/task/[id]',
                params: { id: child.id },
              })
            }
          >
            <Text
              className={
                'text-sm text-left ' +
                (child.done ? 'line-through text-muted-foreground' : '')
              }
            >
              {child.title}
            </Text>
          </Button>
        </View>
      ))}
      {adding ? (
        <SubtaskComposer
          parentId={task.id}
          parentTitle={task.title}
          disabled={saving}
          onClose={() => setAdding(false)}
          onDirtyChange={onDirtyChange}
          onBusyChange={onBusyChange}
        />
      ) : (
        <Button
          variant="ghost"
          className="self-start gap-2 px-3"
          disabled={disabled}
          accessibilityLabel={'Add subtask for ' + task.title}
          onPress={() => setAdding(true)}
        >
          <Plus size={15} color={colors['muted-foreground']} />
          <Text className="text-sm text-muted-foreground">Add subtask</Text>
        </Button>
      )}
    </View>
  );
}
