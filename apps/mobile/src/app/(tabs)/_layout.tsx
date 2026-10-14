import { Tabs } from 'expo-router';
import { CalendarDays, FolderOpen, Inbox } from 'lucide-react-native';
import { useTheme } from '@/providers/ThemeProvider';
export default function TabLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      initialRouteName="week"
      screenOptions={{
        headerShown: false,
        animation: 'none',
        tabBarActiveTintColor: colors['primary-text'],
        tabBarInactiveTintColor: colors['muted-foreground'],
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
        },
        tabBarLabelStyle: { fontFamily: 'Geist_500Medium' },
      }}
    >
      <Tabs.Screen
        name="someday"
        options={{
          title: 'Someday',
          tabBarIcon: ({ color, size }) => <Inbox color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="week"
        options={{
          title: 'Week',
          tabBarIcon: ({ color, size }) => (
            <CalendarDays color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="projects"
        options={{
          title: 'Projects',
          tabBarIcon: ({ color, size }) => (
            <FolderOpen color={color} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
