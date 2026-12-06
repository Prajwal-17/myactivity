import { useKeyboardState } from 'react-native-keyboard-controller';
import { Plus } from 'lucide-react-native';
import { View } from 'react-native';
import { useTheme } from '@/providers/ThemeProvider';
import { Button } from './ui/button';

export function QuickTaskButton({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  const keyboardVisible = useKeyboardState((state) => state.isVisible);
  if (keyboardVisible) return null;
  return (
    <Button
      accessibilityLabel="Add task"
      className="size-12 rounded-full p-0"
      style={{
        elevation: 3,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.12,
        shadowRadius: 6,
      }}
      onPress={onPress}
    >
      <View>
        <Plus size={24} strokeWidth={2} color={colors['primary-foreground']} />
      </View>
    </Button>
  );
}
