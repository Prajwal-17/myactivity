import * as Menu from '@rn-primitives/dropdown-menu';
import type { MenuAction } from '@expo/ui/community/menu';
import { Check, Ellipsis } from 'lucide-react-native';
import { useTheme } from '@/providers/ThemeProvider';
import { Button } from './button';
import { Text } from './text';
import type { NativeMenuProps } from './native-menu.types';

// The Expo native MenuView has no web implementation. Reusables' primitive
// provides focus management, keyboard navigation, Escape and outside dismissal.
export function NativeMenu({
  actions,
  onAction,
  label = 'More page options',
  icon: Icon = Ellipsis,
}: NativeMenuProps) {
  const { colors } = useTheme();
  const flatten = (items: MenuAction[]): MenuAction[] =>
    items.flatMap((item) =>
      item.subactions ? flatten(item.subactions) : [item],
    );
  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <Button variant="ghost" size="icon" accessibilityLabel={label}>
          <Icon
            size={21}
            color={colors['muted-foreground']}
            strokeWidth={1.7}
          />
        </Button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={4}
          className="z-50 min-w-48 rounded-lg border border-border bg-popover p-1 shadow-md"
        >
          {flatten(actions)
            .filter((action) => !action.attributes?.hidden)
            .map((action) => (
              <Menu.Item
                key={action.id ?? action.title}
                disabled={action.attributes?.disabled}
                textValue={action.title}
                accessibilityLabel={
                  action.title + (action.state === 'on' ? ', selected' : '')
                }
                className="min-h-12 flex-row items-center gap-3 rounded-md px-3 py-2 outline-none hover:bg-accent focus:bg-accent"
                onPress={() => onAction(action.id ?? action.title)}
              >
                <Text
                  className={
                    'flex-1 text-sm ' +
                    (action.attributes?.destructive
                      ? 'text-destructive-foreground'
                      : '')
                  }
                >
                  {action.title}
                </Text>
                {action.state === 'on' && (
                  <Check
                    size={17}
                    color={colors['primary-text']}
                    aria-label="Selected"
                  />
                )}
              </Menu.Item>
            ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
