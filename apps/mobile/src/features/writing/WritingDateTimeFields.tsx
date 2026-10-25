import { useState } from 'react';
import { View } from 'react-native';
import { CalendarDays, Clock3 } from 'lucide-react-native';
import {
  calendarDate,
  calendarDayKey,
  formatTime,
} from '@myactivity/shared/domain/dates';
import { writingDate } from '@myactivity/shared/domain';
import DateTimePicker from '@/components/DateTimePicker';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/providers/ThemeProvider';

export function WritingDateTimeFields({
  value,
  onChange,
  time,
  onTimeChange,
  disabled,
}: {
  value: string;
  onChange: (date: string) => void;
  time: string;
  onTimeChange: (time: string) => void;
  disabled: boolean;
}) {
  const [picker, setPicker] = useState<'date' | 'time' | null>(null);
  const { colors, dark } = useTheme();
  const pickerValue = calendarDate(value);
  const [hours, minutes] = time.split(':').map(Number);
  pickerValue.setHours(hours, minutes);
  return (
    <View className="mb-5 gap-2">
      <View className="flex-row flex-wrap gap-2">
        <Button
          variant="outline"
          className="self-start"
          accessibilityLabel={`Thought date: ${writingDate(value)}`}
          disabled={disabled}
          onPress={() => setPicker('date')}
        >
          <CalendarDays size={17} color={colors['muted-foreground']} />
          <Text className="text-sm">{writingDate(value)}</Text>
        </Button>
        <Button
          variant="outline"
          accessibilityLabel={`Thought time: ${formatTime(time)}`}
          disabled={disabled}
          onPress={() => setPicker('time')}
        >
          <Clock3 size={17} color={colors['muted-foreground']} />
          <Text className="text-sm">{formatTime(time)}</Text>
        </Button>
      </View>
      {picker && (
        <DateTimePicker
          value={pickerValue}
          mode={picker}
          themeVariant={dark ? 'dark' : 'light'}
          accentColor={colors['primary-text']}
          onDismiss={() => setPicker(null)}
          onValueChange={(_event, date) => {
            if (picker === 'date') onChange(calendarDayKey(date));
            else
              onTimeChange(
                `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`,
              );
            setPicker(null);
          }}
        />
      )}
    </View>
  );
}
