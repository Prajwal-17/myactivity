import { useCallback, useMemo } from 'react';
import { Pressable, ScrollView, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  useReducedMotion,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { dayKey, dateObject, shiftDay } from '@myactivity/shared/domain/dates';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/providers/ThemeProvider';

export function WeekStrip({
  days,
  selected,
  select,
}: {
  days: string[];
  selected: string;
  select: (value: string) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const scrollDays = width - 32 < 48 * 7 * Math.max(1, fontScale / 1.3);
  const translate = useSharedValue(0);
  const reduced = useReducedMotion();
  const { colors } = useTheme();
  const changeWeek = useCallback(
    (direction: number) => select(shiftDay(selected, direction * 7)),
    [selected, select],
  );
  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!scrollDays)
        .activeOffsetX([-18, 18])
        .failOffsetY([-16, 16])
        .onUpdate((event) => {
          translate.set(reduced ? 0 : event.translationX * 0.2);
        })
        .onEnd((event) => {
          if (
            Math.abs(event.translationX) >= 48 ||
            Math.abs(event.velocityX) > 500
          )
            scheduleOnRN(changeWeek, event.translationX < 0 ? 1 : -1);
          translate.set(
            withSpring(0, { duration: reduced ? 0 : 300, dampingRatio: 1 }),
          );
        }),
    [scrollDays, reduced, changeWeek, translate],
  );
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: translate.get() }],
  }));
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={style} className="mx-4 mb-2 border-y border-border">
        <ScrollView
          horizontal
          scrollEnabled={scrollDays}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1 }}
          accessibilityRole="tablist"
        >
          {days.map((date) => (
            <Pressable
              key={date}
              accessibilityRole="tab"
              accessibilityState={{ selected: selected === date }}
              accessibilityLabel={new Intl.DateTimeFormat(undefined, {
                dateStyle: 'full',
                timeZone: 'Asia/Kolkata',
              }).format(dateObject(date))}
              onPress={() => select(date)}
              className="min-h-16 min-w-12 flex-1 items-center justify-center gap-1 border-b-2 py-2"
              style={({ pressed }) => ({
                borderBottomColor:
                  selected === date ? colors['primary-text'] : 'transparent',
                backgroundColor: pressed ? colors.accent : 'transparent',
              })}
            >
              <Text
                className="text-[11px] font-medium"
                style={{
                  color:
                    selected === date || date === dayKey()
                      ? colors['primary-text']
                      : colors['muted-foreground'],
                }}
              >
                {new Intl.DateTimeFormat('en', {
                  weekday: 'short',
                  timeZone: 'Asia/Kolkata',
                })
                  .format(dateObject(date))
                  .toUpperCase()}
              </Text>
              <Text
                className="text-base font-semibold"
                style={{
                  color:
                    selected === date || date === dayKey()
                      ? colors['primary-text']
                      : colors.foreground,
                }}
              >
                {Number(date.slice(-2))}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </Animated.View>
    </GestureDetector>
  );
}
