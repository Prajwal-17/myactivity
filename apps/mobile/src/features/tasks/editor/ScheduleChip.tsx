import { View } from 'react-native';
import { X, type LucideIcon } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/providers/ThemeProvider';

export function ScheduleChip({
  icon: Icon,
  label,
  accessibilityLabel,
  onPress,
  onClear,
  clearLabel,
  disabled,
}: {
  icon: LucideIcon;
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  onClear?: () => void;
  clearLabel?: string;
  disabled: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View className="min-h-12 max-w-full justify-center">
      <View className="flex-row items-center rounded-lg bg-secondary">
        <Button
          variant="ghost"
          size="sm"
          disabled={disabled}
          onPress={onPress}
          accessibilityLabel={accessibilityLabel}
          className="shrink px-3"
        >
          <Icon size={16} color={colors['muted-foreground']} />
          <Text className="shrink text-sm">{label}</Text>
        </Button>
        {onClear && (
          <Button
            variant="ghost"
            size="sm"
            className="ml-2 min-w-10 px-2"
            disabled={disabled}
            accessibilityLabel={clearLabel}
            onPress={onClear}
          >
            <X size={14} color={colors['muted-foreground']} />
          </Button>
        )}
      </View>
    </View>
  );
}
