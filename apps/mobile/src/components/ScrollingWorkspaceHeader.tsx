import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  type SharedValue,
} from 'react-native-reanimated';
import { Text } from './ui/text';
import { useTheme } from '@/providers/ThemeProvider';

const scrollDistance = 72;
const compactScale = 16 / 22;

export function ScrollingWorkspaceHeader({
  title,
  icon,
  actions,
  scrollY,
}: {
  title: string;
  icon?: ReactNode;
  actions?: ReactNode;
  scrollY: SharedValue<number>;
}) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const [titleWidth, setTitleWidth] = useState(0);
  const titleStyle = useAnimatedStyle(() => {
    const scrollProgress = interpolate(
      scrollY.get(),
      [0, scrollDistance],
      [0, 1],
      Extrapolation.CLAMP,
    );
    // Ease into and out of the movement while keeping it reversible with scroll.
    const progress = reducedMotion
      ? Number(scrollProgress >= 0.5)
      : scrollProgress * scrollProgress * (3 - 2 * scrollProgress);
    const scale = 1 - progress * (1 - compactScale);
    const centeredOffset = Math.max(
      0,
      (width - titleWidth * compactScale) / 2 - 16,
    );
    return {
      transform: [
        {
          translateX: progress * centeredOffset,
        },
        { scale },
      ],
      transformOrigin: 'left center',
    };
  });

  return (
    <View
      style={{ paddingTop: insets.top, backgroundColor: colors.background }}
    >
      <View
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        style={{ minHeight: 56, justifyContent: 'center' }}
      >
        <Animated.View
          onLayout={(event) => setTitleWidth(event.nativeEvent.layout.width)}
          style={[
            {
              alignSelf: 'flex-start',
              marginLeft: 16,
              maxWidth: '65%',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
            },
            titleStyle,
          ]}
        >
          {icon}
          <Text
            role="heading"
            numberOfLines={1}
            className="shrink font-semibold text-[22px] tracking-tight"
          >
            {title}
          </Text>
        </Animated.View>
        <View style={{ position: 'absolute', right: 4, top: 4 }}>
          {actions}
        </View>
      </View>
    </View>
  );
}
