import { View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useTheme } from '@/providers/ThemeProvider';
import { Button } from './button';

export function HeaderIconButton({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Button
      size="icon"
      variant="ghost"
      className="rounded-full"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
    >
      <HeaderGlyph icon={icon} />
    </Button>
  );
}

export function HeaderGlyph({ icon: Icon }: { icon: LucideIcon }) {
  const { colors } = useTheme();
  return (
    <View className="size-9 items-center justify-center rounded-full bg-secondary">
      <Icon size={20} color={colors.foreground} strokeWidth={2} />
    </View>
  );
}
