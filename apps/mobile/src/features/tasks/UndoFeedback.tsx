import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { useWorkspace } from '@/features/workspace/workspace-context';

export function UndoFeedback({ onUndo }: { onUndo: () => void }) {
  const workspace = useWorkspace();
  return (
    <View className="absolute bottom-4 left-4 max-w-[70%] flex-row items-center rounded-lg border border-border bg-popover pl-3">
      <Text className="text-xs text-muted-foreground">Task updated</Text>
      <Button variant="link" disabled={!workspace.online} onPress={onUndo}>
        <Text>Undo</Text>
      </Button>
    </View>
  );
}
