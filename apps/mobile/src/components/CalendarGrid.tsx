import { useCallback, type ComponentProps } from 'react';
import { Platform, View } from 'react-native';
import { Calendar, type CalendarProps } from 'react-native-calendars';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { APP_TIME_ZONE, dateObject } from '@myactivity/shared/domain/dates';
import { useTheme } from '@/providers/ThemeProvider';
import { Button } from './ui/button';
import { Star } from './ui/filled-icons';
import { Text } from './ui/text';

const accessibleDate = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'full',
  timeZone: APP_TIME_ZONE,
});
type DayProps = ComponentProps<NonNullable<CalendarProps['dayComponent']>>;
type HeaderProps = {
  month?: Parameters<NonNullable<CalendarProps['renderHeader']>>[0];
  addMonth: (amount: number) => void;
};

const weekdayFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  timeZone: 'UTC',
});
const weekdays = Array.from({ length: 7 }, (_, index) =>
  weekdayFormat.format(new Date(Date.UTC(2024, 0, 7 + index))),
);

function CalendarHeader({ month, addMonth }: HeaderProps) {
  const { colors } = useTheme();
  return (
    <>
      <View className="flex-row items-center">
        <Button
          variant="ghost"
          size="icon"
          accessibilityLabel="Previous month"
          onPress={() => addMonth(-1)}
        >
          <ChevronLeft size={19} color={colors['muted-foreground']} />
        </Button>
        <Text
          className="flex-1 text-center text-sm font-semibold"
          accessibilityLiveRegion="polite"
        >
          {month?.toString('MMMM yyyy')}
        </Text>
        <Button
          variant="ghost"
          size="icon"
          accessibilityLabel="Next month"
          onPress={() => addMonth(1)}
        >
          <ChevronRight size={19} color={colors['muted-foreground']} />
        </Button>
      </View>
      <View className="flex-row py-1">
        {weekdays.map((day) => (
          <Text
            key={day}
            className="flex-1 text-center text-xs text-muted-foreground"
            numberOfLines={1}
          >
            {day}
          </Text>
        ))}
      </View>
    </>
  );
}

function CalendarDay({
  date,
  state,
  marking,
  onPress,
  today,
}: DayProps & { today: string }) {
  const { colors } = useTheme();
  if (!date) return null;
  const isToday = date.dateString === today;
  const selected = !!marking?.selected;
  const webSelection =
    Platform.OS === 'web' ? { 'aria-pressed': selected } : {};
  const color = selected
    ? colors['selection-foreground']
    : isToday
      ? colors['list-today']
      : state === 'disabled'
        ? colors['muted-foreground']
        : colors.foreground;
  return (
    <Button
      {...webSelection}
      variant="ghost"
      accessibilityLabel={accessibleDate.format(dateObject(date.dateString))}
      accessibilityState={{ selected }}
      accessibilityHint={isToday ? 'Today' : undefined}
      onPress={() => onPress?.(date)}
      className="w-full rounded-lg px-0 py-0"
    >
      <View
        className="min-h-9 min-w-8 items-center justify-center rounded-lg"
        style={
          selected ? { backgroundColor: colors['selection-soft'] } : undefined
        }
      >
        {isToday ? (
          <Star size={17} color={color} />
        ) : (
          <Text className="font-medium text-sm" style={{ color }}>
            {date.day}
          </Text>
        )}
      </View>
    </Button>
  );
}

export function CalendarGrid({
  selected,
  today,
  onSelect,
}: {
  selected?: string | null;
  today: string;
  onSelect: (date: string) => void;
}) {
  const dayComponent = useCallback(
    (props: DayProps) => <CalendarDay {...props} today={today} />,
    [today],
  );
  return (
    <Calendar
      initialDate={selected ?? today}
      markedDates={selected ? { [selected]: { selected: true } } : undefined}
      disableMonthChange
      onDayPress={({ dateString }) => onSelect(dateString)}
      dayComponent={dayComponent}
      customHeader={CalendarHeader}
      style={{ paddingHorizontal: 0 }}
      theme={{ calendarBackground: 'transparent', weekVerticalMargin: 0 }}
    />
  );
}
