import {
  Host,
  DatePickerDialog,
  TimePickerDialog,
} from '@expo/ui/jetpack-compose';
import type { DateTimePickerProps } from '@expo/ui/community/datetime-picker';
import { calendarDayKey } from '@myactivity/shared/domain/dates';
import { useTheme } from '@/providers/ThemeProvider';

// Own the host so Material's dialog, clock and selection share the app theme.
// Material date selection uses UTC calendar days; task scheduling uses the
// selected wall-clock day, independent of the phone's time zone.
export default function DateTimePicker({
  value,
  mode = 'date',
  onValueChange,
  onDismiss,
}: DateTimePickerProps) {
  const { colors, dark } = useTheme();
  const time = mode === 'time';
  const select = (picked: Date) => {
    const result = new Date(picked);
    if (!time) {
      result.setTime(value.getTime());
      result.setFullYear(
        picked.getUTCFullYear(),
        picked.getUTCMonth(),
        picked.getUTCDate(),
      );
    }
    onValueChange?.(
      {
        nativeEvent: {
          timestamp: result.getTime(),
          utcOffset: -result.getTimezoneOffset(),
        },
      },
      result,
    );
  };
  const props = {
    color: colors['primary-text'],
    onDateSelected: select,
    onDismissRequest: () => onDismiss?.(),
    confirmButtonLabel: 'Done',
    dismissButtonLabel: 'Cancel',
    elementColors: {
      containerColor: colors.popover,
      titleContentColor: colors['muted-foreground'],
      headlineContentColor: colors.foreground,
      dayContentColor: colors.foreground,
      weekdayContentColor: colors['muted-foreground'],
      subheadContentColor: colors.foreground,
      navigationContentColor: colors.foreground,
      yearContentColor: colors.foreground,
      selectedDayContentColor: colors['primary-foreground'],
      selectedDayContainerColor: colors.primary,
      selectedYearContentColor: colors['primary-foreground'],
      selectedYearContainerColor: colors.primary,
      dividerColor: colors.border,
      clockDialColor: colors.secondary,
      clockDialSelectedContentColor: colors['primary-foreground'],
      clockDialUnselectedContentColor: colors.foreground,
      selectorColor: colors.primary,
      periodSelectorSelectedContainerColor: colors['primary-soft'],
      periodSelectorSelectedContentColor: colors['primary-text'],
      periodSelectorUnselectedContainerColor: colors.secondary,
      periodSelectorUnselectedContentColor: colors.foreground,
      timeSelectorSelectedContainerColor: colors['primary-soft'],
      timeSelectorSelectedContentColor: colors['primary-text'],
      timeSelectorUnselectedContainerColor: colors.secondary,
      timeSelectorUnselectedContentColor: colors.foreground,
    },
  };
  return (
    <Host
      colorScheme={dark ? 'dark' : 'light'}
      seedColor={colors['primary-text']}
    >
      {time ? (
        <TimePickerDialog
          {...props}
          initialDate={value.toISOString()}
          is24Hour={false}
        />
      ) : (
        <DatePickerDialog
          {...props}
          initialDate={calendarDayKey(value) + 'T00:00:00.000Z'}
        />
      )}
    </Host>
  );
}
