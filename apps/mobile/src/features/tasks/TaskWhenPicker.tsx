import { ScrollView, View } from 'react-native';
import { dayKey } from '@myactivity/shared/domain/dates';
import { CalendarGrid } from '@/components/CalendarGrid';
import { Archive, CalendarX, Moon, Star } from '@/components/ui/filled-icons';
import { PickerDialog, PickerRow } from '@/components/ui/PickerDialog';
import { useTheme } from '@/providers/ThemeProvider';
import { eveningTime, type ScheduleChoice } from './task-scheduling';

export function TaskWhenPicker({
  date,
  time,
  canClear,
  canDefer,
  someday,
  onSelect,
  onClose,
}: {
  date?: string | null;
  time?: string | null;
  canClear: boolean;
  canDefer: boolean;
  someday: boolean;
  onSelect: (choice: ScheduleChoice) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const today = dayKey();
  const eveningSelected = date === today && time === eveningTime;
  function choose(choice: ScheduleChoice) {
    onClose();
    onSelect(choice);
  }
  return (
    <PickerDialog label="When" onClose={onClose}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0, flexShrink: 1 }}
        contentContainerStyle={{ paddingHorizontal: 8, paddingBottom: 8 }}
        keyboardShouldPersistTaps="handled"
      >
        <PickerRow
          label="Today"
          icon={<Star size={21} color={colors['list-today']} />}
          selected={date === today && !eveningSelected}
          onPress={() => choose({ kind: 'today', date: today })}
        />
        <PickerRow
          label="This evening"
          icon={<Moon size={21} color={colors['project-blue']} />}
          selected={eveningSelected}
          onPress={() => choose({ kind: 'evening', date: today })}
        />
        <View className="mt-1">
          <CalendarGrid
            selected={date}
            today={today}
            onSelect={(day) => choose({ kind: 'date', date: day })}
          />
        </View>
        {canDefer && (
          <PickerRow
            label="Someday"
            icon={<Archive size={21} color={colors['list-someday']} />}
            selected={someday}
            onPress={() => choose({ kind: 'someday' })}
          />
        )}
        {canClear && (
          <PickerRow
            label="Clear date"
            icon={<CalendarX size={21} color={colors['muted-foreground']} />}
            onPress={() => choose({ kind: 'date', date: null })}
          />
        )}
      </ScrollView>
    </PickerDialog>
  );
}
