import { View } from 'react-native';
import { MenuView } from '@expo/ui/community/menu';
import { Ellipsis } from 'lucide-react-native';
import { useTheme } from '@/providers/ThemeProvider';
import type { NativeMenuProps } from './native-menu.types';
import { menuIcons } from './menu-icons';
import { menuSections } from './menu-sections';

export function NativeMenu({
  actions,
  onAction,
  label = 'More page options',
  icon: Icon = Ellipsis,
}: NativeMenuProps) {
  const { colors, dark } = useTheme();
  return (
    <MenuView
      colorScheme={dark ? 'dark' : 'light'}
      actions={menuSections(actions).map((section, index) => ({
        id: 'section-' + index,
        title: '',
        displayInline: true,
        subactions: section.map(({ icon, ...action }) => ({
          ...action,
          image: icon ? menuIcons[icon].symbol : action.image,
        })),
      }))}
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
