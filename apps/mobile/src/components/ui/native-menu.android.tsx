import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Host } from '@expo/ui';
import {
  DropdownMenu,
  DropdownMenuItem,
  RNHostView,
  Text as NativeText,
} from '@expo/ui/jetpack-compose';
import { Check, Ellipsis } from 'lucide-react-native';
import { semantics } from '@expo/ui/jetpack-compose/modifiers';
import type { MenuAction } from '@expo/ui/community/menu';
import { useTheme } from '@/providers/ThemeProvider';
import type { NativeMenuProps } from './native-menu.types';

// The community wrapper does not expose its Compose host's seed or popup
// surface. Use the same native menu directly so it shares ToDo's palette.
export function NativeMenu({
  actions,
  onAction,
  label = 'More page options',
  icon: Icon = Ellipsis,
}: NativeMenuProps) {
  const [expanded, setExpanded] = useState(false);
  const { colors, dark } = useTheme();
  const flatten = (items: MenuAction[]): MenuAction[] =>
    items.flatMap((item) =>
      item.subactions ? flatten(item.subactions) : [item],
    );
  return (
    <Host
      matchContents
      colorScheme={dark ? 'dark' : 'light'}
      seedColor={colors['primary-text']}
    >
      <DropdownMenu
        expanded={expanded}
        onDismissRequest={() => setExpanded(false)}
        color={colors.popover}
        properties={{ clippingEnabled: false }}
      >
        <DropdownMenu.Trigger>
          <RNHostView matchContents>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ expanded }}
              onPress={() => setExpanded(true)}
              style={({ pressed }) => ({
                width: 48,
                height: 48,
                borderRadius: 8,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: pressed ? colors.accent : 'transparent',
              })}
            >
              <Icon
                size={21}
                color={colors['muted-foreground']}
                strokeWidth={1.7}
              />
            </Pressable>
          </RNHostView>
        </DropdownMenu.Trigger>
        <DropdownMenu.Items>
          {flatten(actions)
            .filter((action) => !action.attributes?.hidden)
            .map((action) => (
              <DropdownMenuItem
                key={action.id ?? action.title}
                enabled={!action.attributes?.disabled}
                modifiers={[
                  semantics({
                    contentDescription:
                      action.title +
                      (action.state === 'on' ? ', selected' : ''),
                  }),
                ]}
                elementColors={{
                  textColor: action.attributes?.destructive
                    ? colors['destructive-foreground']
                    : colors.foreground,
                  disabledTextColor: colors['muted-foreground'],
                }}
                onClick={() => {
                  setExpanded(false);
                  onAction(action.id ?? action.title);
                }}
              >
                <DropdownMenuItem.Text>
                  <NativeText>{action.title}</NativeText>
                </DropdownMenuItem.Text>
                {action.state === 'on' && (
                  <DropdownMenuItem.TrailingIcon>
                    <RNHostView matchContents>
                      <View style={{ width: 20, height: 20 }}>
                        <Check size={18} color={colors['primary-text']} />
                      </View>
                    </RNHostView>
                  </DropdownMenuItem.TrailingIcon>
                )}
              </DropdownMenuItem>
            ))}
        </DropdownMenu.Items>
      </DropdownMenu>
    </Host>
  );
}
