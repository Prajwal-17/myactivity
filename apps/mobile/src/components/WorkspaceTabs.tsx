import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { dayKey, weekNumber } from '@myactivity/shared/domain/dates';
import { useTheme } from '@/providers/ThemeProvider';

export function WorkspaceTabs() {
  const { colors } = useTheme();
  return (
    <NativeTabs
      backBehavior="history"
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
        selected: {
          fontFamily: 'Geist_500Medium',
          fontSize: 11,
          color: colors['primary-text'],
        },
      }}
      disableIndicator
      rippleColor={colors.foreground + '0d'}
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
