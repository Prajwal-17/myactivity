import { Tabs } from 'expo-router';
import { BottomTabBar } from 'expo-router/build/layouts/Tabs';
import { Platform, Pressable, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWorkspaceInsets } from '@/navigation/use-workspace-insets';
import { workspaceTabs } from '@/navigation/workspace-tabs';
import { useTheme } from '@/providers/ThemeProvider';
import { Text } from './ui/text';
import { useSelectionActive } from '@/features/tasks/task-selection';

const inset = 3;

export function WorkspaceTabs() {
  const { colors } = useTheme();
  const { tabBarHeight, labelLines } = useWorkspaceInsets();
  const { width } = useWindowDimensions();
  const selecting = useSelectionActive();
  const safe = useSafeAreaInsets();
  return (
    <Tabs
      backBehavior="history"
      tabBar={(props) => {
        // Keep the visible order independent of Expo's initial route ordering.
        const focusedKey = props.state.routes[props.state.index]?.key;
        const routes = [...props.state.routes].sort(
          (a, b) =>
            workspaceTabs.findIndex((tab) => tab.name === a.name) -
            workspaceTabs.findIndex((tab) => tab.name === b.name),
        );
        return (
          <BottomTabBar
            {...props}
            state={{
              ...props.state,
              routes,
              index: routes.findIndex((route) => route.key === focusedKey),
            }}
          />
        );
      }}
      safeAreaInsets={{ top: 0, bottom: 0, left: 0, right: 0 }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.foreground,
        tabBarInactiveTintColor: colors['muted-foreground'],
        tabBarPosition: 'bottom',
        tabBarVariant: 'uikit',
        tabBarLabelPosition: 'below-icon',
        tabBarHideOnKeyboard: true,
        tabBarActiveBackgroundColor: colors['primary-soft'],
        tabBarIconStyle: { height: 22 },
        tabBarButton:
          Platform.OS === 'android'
            ? ({ onPress, onLongPress, children, style, ...props }) => (
                <Pressable
                  role={props.role}
                  aria-label={props['aria-label']}
                  aria-selected={props['aria-selected']}
                  testID={props.testID}
                  onPress={onPress}
                  onLongPress={onLongPress}
                  style={style}
                >
                  {children}
                </Pressable>
              )
            : undefined,
        tabBarItemStyle: {
          minHeight: 48,
          borderRadius: tabBarHeight / 2,
          overflow: 'hidden',
        },
        tabBarLabel: ({ color, children }) => (
          <Text
            numberOfLines={labelLines}
            className="text-xs font-medium"
            style={{ color, textAlign: 'center' }}
          >
            {children}
          </Text>
        ),
        tabBarStyle: {
          display: selecting ? 'none' : 'flex',
          backgroundColor: colors.card,
          height: tabBarHeight,
          borderTopWidth: 0,
          borderRadius: tabBarHeight / 2,
          paddingHorizontal: inset,
          paddingBottom: inset,
          paddingTop: inset,
          width: Math.min(
            440,
            width - 2 * (Math.max(safe.left, safe.right) + 16),
          ),
          alignSelf: 'center',
          marginBottom: safe.bottom + 2,
          marginTop: 0,
          elevation: 3,
          shadowColor: '#000',
          shadowOpacity: 0.12,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 3 },
        },
      }}
    >
      {/* Match Expo Router's initial route ordering to avoid reconciliation on mount. */}
      {[...workspaceTabs]
        .sort((a, b) =>
          a.name === 'today'
            ? -1
            : b.name === 'today'
              ? 1
              : a.name.length - b.name.length,
        )
        .map(({ name, title, color, icon: Icon }) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title,
              tabBarIcon: () => <Icon size={18} color={colors[color]} />,
            }}
          />
        ))}
    </Tabs>
  );
}
