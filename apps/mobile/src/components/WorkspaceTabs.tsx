import { Tabs } from 'expo-router';
import { View, type ColorValue } from 'react-native';
import {
  CalendarDays,
  LayoutList,
  Sun,
  type LucideIcon,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWorkspaceInsets } from '@/navigation/use-workspace-insets';
import { useTheme } from '@/providers/ThemeProvider';
import { Text } from './ui/text';

export function WorkspaceTabs() {
  const { colors } = useTheme();
  const { rail, tabBarHeight, labelLines } = useWorkspaceInsets();
  const insets = useSafeAreaInsets();
  const bar = {
    backgroundColor: colors.card,
    borderColor: colors.border,
    elevation: 0,
  };
  return (
    <Tabs
      backBehavior="history"
      safeAreaInsets={insets}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.foreground,
        tabBarInactiveTintColor: colors['muted-foreground'],
        tabBarPosition: rail ? 'left' : 'bottom',
        tabBarVariant: rail ? 'material' : 'uikit',
        tabBarLabelPosition: rail ? 'beside-icon' : 'below-icon',
        tabBarHideOnKeyboard: true,
        tabBarLabel: ({ color, children }) => (
          <Text
            numberOfLines={labelLines}
            className="text-xs font-medium"
            style={{ color, textAlign: rail ? 'left' : 'center' }}
          >
            {children}
          </Text>
        ),
        tabBarStyle: rail
          ? {
              ...bar,
              width: 160 + insets.left,
              paddingLeft: insets.left + 8,
              paddingRight: 8,
              paddingTop: insets.top + 12,
            }
          : {
              ...bar,
              position: 'absolute',
              height: tabBarHeight + insets.bottom,
              paddingTop: 6,
            },
      }}
    >
      <Tabs.Screen
        name="today"
        options={{
          title: 'Today',
          tabBarIcon: (props) => <WorkspaceTabIcon icon={Sun} {...props} />,
        }}
      />
      <Tabs.Screen
        name="upcoming"
        options={{
          title: 'Upcoming',
          tabBarIcon: (props) => (
            <WorkspaceTabIcon icon={CalendarDays} {...props} />
          ),
        }}
      />
      <Tabs.Screen
        name="lists"
        options={{
          title: 'Lists',
          tabBarIcon: (props) => (
            <WorkspaceTabIcon icon={LayoutList} {...props} />
          ),
        }}
      />
      <Tabs.Screen name="week" options={{ href: null }} />
      <Tabs.Screen name="someday" options={{ href: null }} />
      <Tabs.Screen
        name="projects"
        options={{ href: null, tabBarStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="profile"
        options={{ href: null, tabBarStyle: { display: 'none' } }}
      />
    </Tabs>
  );
}

function WorkspaceTabIcon({
  icon: Icon,
  color,
  focused,
}: {
  icon: LucideIcon;
  color: ColorValue;
  focused: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        width: 50,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? colors['selection-soft'] : 'transparent',
      }}
    >
      <Icon
        size={21}
        strokeWidth={focused ? 2 : 1.7}
        color={focused ? colors['project-blue'] : color}
      />
    </View>
  );
}
