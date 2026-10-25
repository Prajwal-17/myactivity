import { Tabs } from 'expo-router';
import { Text, View, type ColorValue } from 'react-native';
import {
  CalendarDays,
  Folder,
  Inbox,
  NotebookPen,
  UserCircle,
  type LucideIcon,
} from 'lucide-react-native';
import { useKeyboardState } from 'react-native-keyboard-controller';
import { dayKey, weekNumber } from '@myactivity/shared/domain/dates';
import { useWorkspaceInsets } from '@/navigation/use-workspace-insets';
import { useTheme } from '@/providers/ThemeProvider';

export function WorkspaceTabs() {
  const { colors } = useTheme();
  const { tabBarHeight, tabBarBottom, tabBarSideInset, labelLines } =
    useWorkspaceInsets();
  const keyboardVisible = useKeyboardState((state) => state.isVisible);
  return (
    // Router's bottom tabs allow an inset dock on both platforms while keeping
    // the existing native screen stacks and visited-tab Back history.
    <Tabs
      initialRouteName="week"
      backBehavior="history"
      safeAreaInsets={{ bottom: 0, left: 0, right: 0 }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors['primary-text'],
        tabBarInactiveTintColor: colors['muted-foreground'],
        tabBarLabelPosition: 'below-icon',
        tabBarAllowFontScaling: true,
        tabBarLabel: ({ color, children }) => (
          <Text
            numberOfLines={labelLines}
            style={{
              color,
              fontFamily: 'Geist_500Medium',
              fontSize: 11,
              lineHeight: 16,
              textAlign: 'center',
            }}
          >
            {children}
          </Text>
        ),
        tabBarIconStyle: { width: 48, height: 28, marginBottom: 4 },
        tabBarStyle: {
          // The default hide animation assumes a bar flush with the edge.
          display: keyboardVisible ? 'none' : 'flex',
          position: 'absolute',
          start: tabBarSideInset,
          end: tabBarSideInset,
          bottom: tabBarBottom,
          height: tabBarHeight,
          paddingHorizontal: 4,
          paddingTop: 4,
          paddingBottom: 4,
          borderTopWidth: 0,
          borderRadius: 32,
          backgroundColor: colors.popover,
          shadowColor: colors.overlay,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.6,
          shadowRadius: 12,
          elevation: 6,
        },
      }}
    >
      <Tabs.Screen
        name="someday"
        options={{
          title: 'Someday',
          tabBarAccessibilityLabel: 'Someday',
          tabBarIcon: (props) => <WorkspaceTabIcon icon={Inbox} {...props} />,
        }}
      />
      <Tabs.Screen
        name="week"
        options={{
          title: 'Week ' + weekNumber(dayKey()),
          tabBarAccessibilityLabel: 'Week ' + weekNumber(dayKey()),
          tabBarIcon: (props) => (
            <WorkspaceTabIcon icon={CalendarDays} {...props} />
          ),
        }}
      />
      <Tabs.Screen
        name="projects"
        options={{
          title: 'Projects',
          tabBarAccessibilityLabel: 'Projects',
          tabBarIcon: (props) => <WorkspaceTabIcon icon={Folder} {...props} />,
        }}
      />
      <Tabs.Screen
        name="writing"
        options={{
          title: 'Writing',
          tabBarAccessibilityLabel: 'Writing',
          tabBarIcon: (props) => (
            <WorkspaceTabIcon icon={NotebookPen} {...props} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarAccessibilityLabel: 'Profile',
          tabBarIcon: (props) => (
            <WorkspaceTabIcon icon={UserCircle} {...props} />
          ),
        }}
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
        width: 48,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? colors['primary-soft'] : 'transparent',
      }}
    >
      <Icon size={22} strokeWidth={focused ? 2 : 1.7} color={color} />
    </View>
  );
}
