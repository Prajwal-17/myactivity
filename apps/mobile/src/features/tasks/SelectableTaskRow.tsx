import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useTheme } from '@/providers/ThemeProvider';
import { useTaskSelection } from './task-selection';
import { useTaskComposer } from './editor/task-composer-context';

const threshold = 48;

export function SelectableTaskRow({
  id,
  title,
  children,
  enabled,
}: {
  id: string;
  title: string;
  children: ReactNode;
  enabled: boolean;
}) {
  const { colors } = useTheme();
  const { active, ids, toggle } = useTaskSelection();
  const selected = ids.has(id);
  const offset = useSharedValue(0);
  const origin = useSharedValue(0);
  const reduced = useReducedMotion();
  const composer = useTaskComposer();
  const onToggle = () => {
    if (active || !composer?.hasSubtaskDraft()) toggle(id);
  };
  const pan = Gesture.Pan()
    .enabled(enabled)
    .maxPointers(1)
    .activeOffsetX(14)
    .failOffsetX(-10)
    .failOffsetY([-12, 12])
    .onBegin((event) => {
      origin.set(event.absoluteX);
    })
    .onUpdate((event) => {
      offset.set(
        Math.max(0, Math.min(event.absoluteX - origin.get(), threshold)),
      );
    })
    .onEnd((event, success) => {
      if (success && event.absoluteX - origin.get() >= threshold) {
        scheduleOnRN(onToggle);
      }
    })
    .onFinalize(() => {
      offset.set(reduced ? 0 : withTiming(0, { duration: 120 }));
    });
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: reduced ? 0 : offset.get() * 0.6 }],
  }));
  const reveal = useAnimatedStyle(() => ({
    opacity: offset.get() / threshold,
  }));
  const content = (
    <View
      className="min-h-12 flex-row items-start rounded-xl"
      pointerEvents={active ? 'none' : 'auto'}
      accessibilityElementsHidden={active}
      importantForAccessibility={active ? 'no-hide-descendants' : 'auto'}
      aria-hidden={active || undefined}
      style={{
        backgroundColor: selected
          ? colors['selection-soft']
          : colors.background,
      }}
    >
      {children}
      {active && (
        <View className="w-12 items-center justify-center self-stretch">
          <View
            className="size-5 items-center justify-center rounded-full border"
            style={{
              borderColor: selected
                ? colors.foreground
                : colors['muted-foreground'],
              backgroundColor: selected ? colors.foreground : 'transparent',
            }}
          >
            {selected && (
              <Check size={13} strokeWidth={2.6} color={colors.background} />
            )}
          </View>
        </View>
      )}
    </View>
  );
  return (
    <GestureDetector gesture={pan} touchAction="pan-y">
      <View collapsable={false} className="overflow-hidden rounded-xl">
        <Animated.View
          pointerEvents="none"
          className="absolute inset-y-0 left-0 w-7 items-center justify-center"
          style={reveal}
        >
          <Check size={16} color={colors['selection-foreground']} />
        </Animated.View>
        <Animated.View style={motion}>
          {content}
          {active && (
            <Pressable
              className="absolute inset-0"
              role="checkbox"
              accessibilityLabel={title}
              accessibilityState={{ checked: selected }}
              aria-checked={selected}
              onPress={onToggle}
            />
          )}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}
