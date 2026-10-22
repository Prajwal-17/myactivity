import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useWorkspaceInsets } from '@/navigation/use-workspace-insets';

export function UndoFeedback({ onUndo }: { onUndo: () => void }) {
  const workspace = useWorkspace();
  const { bottomInset } = useWorkspaceInsets();
  return (
    <View
      className="absolute left-4 right-24 flex-row items-center justify-between rounded-lg border border-border bg-popover pl-3"
      style={{ bottom: bottomInset + 16 }}
    >
      <Text className="flex-1 text-xs text-muted-foreground">Task updated</Text>
      <Button variant="link" disabled={!workspace.ready} onPress={onUndo}>
        <Text>Undo</Text>
      </Button>
    </View>
  );
}
