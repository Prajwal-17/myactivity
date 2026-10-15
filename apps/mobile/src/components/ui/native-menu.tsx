import { View } from 'react-native';
import { MenuView, type MenuAction } from '@expo/ui/community/menu';
import { Ellipsis, type LucideIcon } from 'lucide-react-native';
import { useTheme } from '@/providers/ThemeProvider';

export function NativeMenu({
  actions,
  onAction,
  label = 'More page options',
  icon: Icon = Ellipsis,
}: {
  actions: MenuAction[];
  onAction: (id: string) => void;
  label?: string;
  icon?: LucideIcon;
}) {
  const { colors, dark } = useTheme();
  return (
    <MenuView
      colorScheme={dark ? 'dark' : 'light'}
      actions={actions}
      onPressAction={({ nativeEvent }) => onAction(nativeEvent.event)}
      style={{ minWidth: 48, minHeight: 48 }}
      testID={label}
    >
      <View
        accessibilityRole="button"
        accessibilityLabel={label}
        style={{
          width: 48,
          height: 48,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon size={21} color={colors['muted-foreground']} strokeWidth={1.7} />
      </View>
    </MenuView>
  );
}
