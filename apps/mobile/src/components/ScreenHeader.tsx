import { useRef, useState, type ComponentRef } from 'react';
import { Platform, View, useWindowDimensions } from 'react-native';
import type { NativeStackHeaderProps } from 'expo-router/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';
import { SafeAreaView } from './ui/safe-area';
import { HeaderIconButton } from './ui/HeaderIconButton';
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
  const insets = useSafeAreaInsets();
  const headerRef = useRef<ComponentRef<typeof View>>(null);
  const [androidTop, setAndroidTop] = useState(insets.top);
  const { fontScale } = useWindowDimensions();
  const title =
    typeof options.headerTitle === 'string'
      ? options.headerTitle
      : (options.title ?? route.name);
  return (
    <SafeAreaView
      ref={headerRef}
      edges={
        Platform.OS === 'android' ? ['left', 'right'] : ['top', 'left', 'right']
      }
      onLayout={
        Platform.OS === 'android'
          ? () => {
              headerRef.current?.measureInWindow((_x, y) => {
                setAndroidTop(Math.max(0, insets.top - y));
              });
            }
          : undefined
      }
      style={{
        backgroundColor: colors.background,
        paddingTop: Platform.OS === 'android' ? androidTop : undefined,
      }}
    >
      <View
        className="flex-row items-center gap-1 px-3"
        style={{
          height: Math.max(48, Math.ceil(24 * fontScale) + 8),
        }}
      >
        {options.headerLeft
          ? options.headerLeft({
              tintColor: colors.foreground,
              canGoBack: !!back,
            })
          : back && (
              <HeaderIconButton
                icon={ChevronLeft}
                label="Go back"
                onPress={navigation.goBack}
              />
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
