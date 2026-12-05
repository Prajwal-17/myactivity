import { View, useWindowDimensions } from 'react-native';
import type { NativeStackHeaderProps } from 'expo-router/native-stack';
import { ChevronLeft } from 'lucide-react-native';
import { SafeAreaView } from './ui/safe-area';
import { Button } from './ui/button';
import { Text } from './ui/text';
import { useTheme } from '@/providers/ThemeProvider';

/** Android and web share one measured app bar. Safe-area padding belongs here,
 * once, rather than in both a native toolbar and its nested content. */
export function ScreenHeader({
  options,
  navigation,
  route,
  back,
}: NativeStackHeaderProps) {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const title =
    typeof options.headerTitle === 'string'
      ? options.headerTitle
      : (options.title ?? route.name);
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={{ backgroundColor: colors.background }}
    >
      <View
        className="flex-row items-center gap-1 px-3 py-1"
        style={{ height: Math.max(56, Math.ceil(24 * fontScale) + 8) }}
      >
        {back && (
          <Button
            variant="ghost"
            size="icon"
            accessibilityLabel="Go back"
            onPress={navigation.goBack}
          >
            <ChevronLeft
              size={22}
              color={colors.foreground}
              strokeWidth={1.8}
            />
          </Button>
        )}
        {typeof options.headerTitle === 'function' ? (
          <View className="min-w-0 flex-1">
            {options.headerTitle({
              children: title,
              tintColor: colors.foreground,
            })}
          </View>
        ) : (
          <Text
            role="heading"
            numberOfLines={1}
            className="min-w-0 flex-1 px-1 font-semibold text-xl"
            style={options.headerTitleStyle}
          >
            {title}
          </Text>
        )}
        <View className="shrink-0 flex-row items-center">
          {options.headerRight?.({
            tintColor: colors.foreground,
            canGoBack: !!back,
          })}
        </View>
      </View>
    </SafeAreaView>
  );
}
