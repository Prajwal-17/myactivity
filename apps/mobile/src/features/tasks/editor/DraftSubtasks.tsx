import {
  MAX_SUBTASKS,
  MAX_TASK_TITLE_LENGTH,
} from '@myactivity/shared/domain/constants';
import { useState } from 'react';
import { View } from 'react-native';
import { Plus, X } from 'lucide-react-native';
import * as Crypto from 'expo-crypto';
import type { Task } from '@myactivity/shared/domain';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/providers/ThemeProvider';

export function DraftSubtasks({
  value,
  onChange,
  disabled,
}: {
  value: Task['subtasks'];
  onChange: (value: Task['subtasks']) => void;
  disabled: boolean;
}) {
  const { colors } = useTheme();
  const [focusId, setFocusId] = useState<string | null>(null);
  function add() {
    if (disabled || value.length >= MAX_SUBTASKS) return;
    const empty = value.find((child) => !child.title.trim());
    if (empty) return;
    const id = Crypto.randomUUID();
    setFocusId(id);
    onChange([...value, { id, title: '', done: false }]);
  }
  return (
    <View className="gap-2 border-t border-border pt-4">
      <Text className="font-medium text-sm text-muted-foreground">
        Subtasks
      </Text>
      {value.map((child, index) => (
        <View
          key={child.id}
          className="flex-row items-center border-b border-border"
        >
          <Checkbox
            checked={child.done}
            disabled={disabled}
            accessibilityLabel={'Complete subtask ' + (index + 1)}
            onCheckedChange={(done) =>
              onChange(
                value.map((row) =>
                  row.id === child.id ? { ...row, done: !!done } : row,
                ),
              )
            }
          />
          <Input
            autoFocus={child.id === focusId}
            value={child.title}
            onChangeText={(title) =>
              onChange(
                value.map((row) =>
                  row.id === child.id ? { ...row, title } : row,
                ),
              )
            }
            accessibilityLabel={'Subtask ' + (index + 1)}
            placeholder="What’s the next step?"
            maxLength={MAX_TASK_TITLE_LENGTH}
            editable={!disabled}
            className="flex-1 border-0 bg-transparent px-0 text-sm focus-visible:ring-0"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={add}
          />
          <Button
            variant="ghost"
            size="icon"
            disabled={disabled}
            accessibilityLabel={'Remove subtask ' + (index + 1)}
            onPress={() => onChange(value.filter((row) => row.id !== child.id))}
          >
            <X size={16} color={colors['muted-foreground']} />
          </Button>
        </View>
      ))}
      <Button
        variant="ghost"
        size="sm"
        className="self-start px-0"
        disabled={disabled || value.length >= MAX_SUBTASKS}
        onPress={add}
      >
        <Plus size={16} color={colors['muted-foreground']} />
        <Text className="text-sm text-muted-foreground">Add subtask</Text>
      </Button>
    </View>
  );
}
