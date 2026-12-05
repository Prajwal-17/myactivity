import { Pressable, View } from 'react-native';
import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/providers/ThemeProvider';
import type { DestinationColor } from './list-destinations';

export function DestinationRow({
  title,
  icon: Icon,
  color = 'project-blue',
  fillOpacity = 0,
  detail,
  leading,
  onPress,
}: {
  title: string;
  icon?: LucideIcon;
  color?: DestinationColor;
  fillOpacity?: number;
  detail?: string;
  leading?: React.ReactNode;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      role="button"
      className="min-h-12 flex-row items-center gap-3 rounded-lg px-3 py-2 active:bg-accent"
      onPress={onPress}
    >
      <View className="w-7 items-center">
        {leading ??
          (Icon && (
            <Icon
              size={20}
              strokeWidth={1.8}
              color={colors[color]}
              fill={fillOpacity ? colors[color] : 'none'}
              fillOpacity={fillOpacity}
            />
          ))}
      </View>
      <Text className="min-w-0 flex-1">{title}</Text>
      {detail && (
        <Text className="text-sm text-muted-foreground">{detail}</Text>
      )}
      <ChevronRight size={16} color={colors['muted-foreground']} />
    </Pressable>
  );
}
