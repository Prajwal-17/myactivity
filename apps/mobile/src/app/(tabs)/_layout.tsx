import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { dayKey, weekNumber } from '@todo/domain/dates';
import { useTheme } from '@/providers/ThemeProvider';

export const unstable_settings = { initialRouteName: 'week' };
export default function TabLayout() {
  const { colors } = useTheme();
  return (
    <NativeTabs
      backgroundColor={colors.sidebar}
      tintColor={colors['primary-text']}
      iconColor={{
        default: colors['muted-foreground'],
        selected: colors['primary-text'],
      }}
      labelStyle={{
        default: {
          fontFamily: 'Geist_500Medium',
          fontSize: 11,
          color: colors['muted-foreground'],
        },
        selected: { color: colors['primary-text'] },
      }}
      indicatorColor={colors['primary-soft']}
      shadowColor={colors.border}
      disableTransparentOnScrollEdge
      labelVisibilityMode="labeled"
    >
      <NativeTabs.Trigger name="someday">
        <NativeTabs.Trigger.Icon sf="tray" md="inbox" />
        <NativeTabs.Trigger.Label>Someday</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="week">
        <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
        <NativeTabs.Trigger.Label>
          {'Week ' + weekNumber(dayKey())}
        </NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="projects">
        <NativeTabs.Trigger.Icon sf="folder" md="folder" />
        <NativeTabs.Trigger.Label>Projects</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Icon sf="person.crop.circle" md="account_circle" />
        <NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
