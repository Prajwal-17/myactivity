import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { ChevronDown, ChevronRight } from 'lucide-react-native';
import { useTheme } from '@/providers/ThemeProvider';
import { Text } from './text';

export function NavigationRow({
  title,
  leading,
  detail,
  showChevron = true,
  expanded,
  accessibilityLabel,
  onPress,
}: {
  title: string;
  leading: ReactNode;
  detail?: string;
  showChevron?: boolean;
  expanded?: boolean;
  accessibilityLabel?: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const Disclosure = expanded ? ChevronDown : ChevronRight;
  return (
    <Pressable
      role="button"
      accessibilityLabel={accessibilityLabel}
      aria-expanded={expanded}
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      className="min-h-12 flex-row items-center gap-3 rounded-xl px-2 py-2"
      style={({ pressed }) => ({
        backgroundColor: pressed ? colors.secondary : 'transparent',
      })}
      onPress={onPress}
    >
      <View className="w-6 items-center">{leading}</View>
      <Text
        className={
          expanded === undefined
            ? 'min-w-0 flex-1'
            : 'min-w-0 flex-1 font-semibold'
        }
      >
        {title}
      </Text>
      {!!detail && (
        <Text
          className="text-sm text-muted-foreground"
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {detail}
        </Text>
      )}
      {showChevron && (
        <Disclosure
          size={15}
          strokeWidth={1.8}
          color={colors['muted-foreground']}
        />
      )}
    </Pressable>
  );
}
