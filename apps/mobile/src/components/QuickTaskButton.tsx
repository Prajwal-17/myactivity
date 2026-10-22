import { useKeyboardState } from 'react-native-keyboard-controller';
import { Plus } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/providers/ThemeProvider';
import { useWorkspaceInsets } from '@/navigation/use-workspace-insets';
import { Button } from './ui/button';

export function QuickTaskButton({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  const { bottomInset } = useWorkspaceInsets();
  const keyboardVisible = useKeyboardState((state) => state.isVisible);
  if (keyboardVisible) return null;
  return (
    <Button
      accessibilityLabel="Add task"
      className="absolute right-5 size-14 rounded-2xl p-0"
      style={{
        bottom: bottomInset + 16,
        elevation: 3,
        shadowColor: colors.foreground,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.12,
        shadowRadius: 6,
      }}
      onPress={() => {
        void Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
    >
      <Plus size={24} strokeWidth={1.8} color={colors['primary-foreground']} />
    </Button>
  );
}
