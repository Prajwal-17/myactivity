import { Tabs } from 'expo-router';
import { CalendarDays, Folder, Inbox, UserCircle } from 'lucide-react-native';
import { dayKey, weekNumber } from '@myactivity/shared/domain/dates';
import { useTheme } from '@/providers/ThemeProvider';

// NativeTabs' web fallback is a floating text strip, which obscures screen
// headers. The web preview uses Router's accessible bottom-tab implementation.
export function WorkspaceTabs() {
  const { colors } = useTheme();
  return (
    <Tabs
      initialRouteName="week"
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors['primary-text'],
        tabBarInactiveTintColor: colors['muted-foreground'],
        tabBarStyle: {
          backgroundColor: colors.sidebar,
          borderTopColor: colors.border,
          height: 68,
        },
        tabBarLabelStyle: { fontFamily: 'Geist_500Medium', fontSize: 11 },
        tabBarItemStyle: { paddingVertical: 6 },
      }}
    >
      <Tabs.Screen
        name="someday"
        options={{
          title: 'Someday',
          tabBarIcon: ({ color }) => <Inbox size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="week"
        options={{
          title: 'Week ' + weekNumber(dayKey()),
          tabBarIcon: ({ color }) => <CalendarDays size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="projects"
        options={{
          title: 'Projects',
          tabBarIcon: ({ color }) => <Folder size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color }) => <UserCircle size={22} color={color} />,
        }}
      />
    </Tabs>
  );
}
