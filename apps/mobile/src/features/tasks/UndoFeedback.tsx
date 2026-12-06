import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { useWorkspace } from '@/features/workspace/workspace-context';

export function UndoFeedback({ onUndo }: { onUndo: () => void }) {
  const workspace = useWorkspace();
  return (
    <View
      className="min-w-0 flex-1 flex-row items-center justify-between rounded-lg border border-border bg-popover pl-3"
      accessibilityLiveRegion="polite"
    >
      <Text className="flex-1 text-xs text-muted-foreground">Task updated</Text>
      <Button variant="link" disabled={!workspace.ready} onPress={onUndo}>
        <Text>Undo</Text>
      </Button>
    </View>
  );
}
