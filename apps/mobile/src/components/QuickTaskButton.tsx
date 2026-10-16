import { useSegments } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardState } from 'react-native-keyboard-controller';
import { Plus } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/providers/ThemeProvider';
import { Button } from './ui/button';

export function QuickTaskButton({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const segments = useSegments();
  const keyboardVisible = useKeyboardState((state) => state.isVisible);
  if (keyboardVisible) return null;
  return (
    <Button
      accessibilityLabel="Add task"
      className="absolute right-5 size-14 rounded-2xl p-0"
      style={{
        bottom: segments[0] === '(tabs)' ? 20 : Math.max(insets.bottom, 16),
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
      <Plus size={25} strokeWidth={1.8} color={colors['primary-foreground']} />
    </Button>
  );
}
