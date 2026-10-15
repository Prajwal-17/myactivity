import { View } from 'react-native';
import Svg, { Rect, Path } from 'react-native-svg';
import { Text } from './ui/text';

export function Logo({ small = false }: { small?: boolean }) {
  const size = small ? 24 : 32;
  return (
    <View className="flex-row items-center gap-2.5" accessibilityLabel="ToDo">
      <Svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        accessibilityElementsHidden
      >
        <Rect width={40} height={40} rx={12} fill="#a6be18" />
        <Path
          d="M11 13h18M11 20h13M11 27h8"
          fill="none"
          stroke="#172000"
          strokeWidth={3.5}
          strokeLinecap="round"
        />
      </Svg>
      <Text
        className={small ? 'font-semibold text-xl' : 'font-semibold text-3xl'}
      >
        ToDo<Text className="text-primary-text">.</Text>
      </Text>
    </View>
  );
}
