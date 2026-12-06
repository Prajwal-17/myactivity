import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Host } from '@expo/ui';
import {
  DropdownMenu,
  DropdownMenuItem,
  HorizontalDivider,
  RNHostView,
  Text as NativeText,
} from '@expo/ui/jetpack-compose';
import { Check, Ellipsis } from 'lucide-react-native';
import { semantics } from '@expo/ui/jetpack-compose/modifiers';
import { HeaderGlyph } from './HeaderIconButton';
import { useTheme } from '@/providers/ThemeProvider';
import type { NativeMenuProps } from './native-menu.types';
import { menuIcons } from './menu-icons';
import { menuSections } from './menu-sections';

// The community wrapper does not expose its Compose host's seed or popup
// surface. Use the same native menu directly so it shares MyActivity's palette.
export function NativeMenu({
  actions,
  onAction,
  label = 'More page options',
  icon: Icon = Ellipsis,
  rounded = false,
}: NativeMenuProps) {
  const [expanded, setExpanded] = useState(false);
  const { colors, dark } = useTheme();
  return (
    <Host
      // A toolbar anchor needs finite bounds. Matching a Compose Host to its
      // nested RNHostView can inflate the enclosing navigation header.
      style={{ width: 48, height: 48, flexShrink: 0 }}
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
                borderRadius: rounded ? 24 : 8,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: pressed ? colors.accent : 'transparent',
              })}
            >
              {rounded ? (
                <HeaderGlyph icon={Icon} />
              ) : (
                <Icon
                  size={20}
                  color={colors['muted-foreground']}
                  strokeWidth={1.7}
                />
              )}
            </Pressable>
          </RNHostView>
        </DropdownMenu.Trigger>
        <DropdownMenu.Items>
          {menuSections(actions).flatMap((section, index) => [
            ...(index
              ? [
                  <HorizontalDivider
                    key={'divider-' + index}
                    color={colors.border}
                  />,
                ]
              : []),
            ...section.map((action) => {
              const ActionIcon = action.icon
                ? menuIcons[action.icon].component
                : null;
              return (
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
                  {ActionIcon && (
                    <DropdownMenuItem.LeadingIcon>
                      <RNHostView matchContents>
                        <View
                          style={{
                            width: 20,
                            height: 20,
                            opacity: action.attributes?.disabled ? 0.5 : 1,
                          }}
                        >
                          <ActionIcon
                            size={18}
                            color={
                              action.attributes?.destructive
                                ? colors['destructive-foreground']
                                : colors['muted-foreground']
                            }
                            strokeWidth={1.7}
                          />
                        </View>
                      </RNHostView>
                    </DropdownMenuItem.LeadingIcon>
                  )}
                  <DropdownMenuItem.Text>
                    <NativeText style={{ fontSize: 14 }}>
                      {action.title}
                    </NativeText>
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
              );
            }),
          ])}
        </DropdownMenu.Items>
      </DropdownMenu>
    </Host>
  );
}
