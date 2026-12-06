import * as Menu from '@rn-primitives/dropdown-menu';
import { Check, Ellipsis } from 'lucide-react-native';
import { HeaderGlyph } from './HeaderIconButton';
import { useTheme } from '@/providers/ThemeProvider';
import { Button } from './button';
import { Text } from './text';
import type { NativeMenuProps } from './native-menu.types';
import { menuIcons } from './menu-icons';
import { menuSections } from './menu-sections';

// The Expo native MenuView has no web implementation. Reusables' primitive
// provides focus management, keyboard navigation, Escape and outside dismissal.
export function NativeMenu({
  actions,
  onAction,
  label = 'More page options',
  icon: Icon = Ellipsis,
  rounded = false,
}: NativeMenuProps) {
  const { colors } = useTheme();
  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <Button
          variant="ghost"
          size="icon"
          accessibilityLabel={label}
          className={rounded ? 'rounded-full' : undefined}
        >
          {rounded ? (
            <HeaderGlyph icon={Icon} />
          ) : (
            <Icon
              size={21}
              color={colors['muted-foreground']}
              strokeWidth={1.7}
            />
          )}
        </Button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={4}
          className="z-50 min-w-48 rounded-lg border border-border bg-popover p-1 shadow-md"
        >
          {menuSections(actions).flatMap((section, index) => [
            ...(index
              ? [
                  <Menu.Separator
                    key={'divider-' + index}
                    className="my-1 h-px bg-border"
                  />,
                ]
              : []),
            ...section.map((action) => {
              const ActionIcon = action.icon
                ? menuIcons[action.icon].component
                : null;
              return (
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
                  {ActionIcon && (
                    <ActionIcon
                      size={18}
                      strokeWidth={1.7}
                      color={
                        action.attributes?.destructive
                          ? colors['destructive-foreground']
                          : colors['muted-foreground']
                      }
                    />
                  )}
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
              );
            }),
          ])}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
