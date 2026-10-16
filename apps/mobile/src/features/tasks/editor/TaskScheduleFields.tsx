import { useState } from 'react';
import { View } from 'react-native';
import { Controller, type UseFormReturn } from 'react-hook-form';
import { CalendarDays, Clock3 } from 'lucide-react-native';
import {
  calendarDate,
  calendarDayKey,
  dayKey,
  formatTime,
  taskDateLabel,
} from '@myactivity/shared/domain/dates';
import DateTimePicker from '@/components/DateTimePicker';
import { SelectField } from '@/components/ui/select-field';
import { InlineError } from '@/components/ui/feedback';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useTheme } from '@/providers/ThemeProvider';
import type { TaskFormValues } from './use-task-editor';
import { ScheduleChip } from './ScheduleChip';

export function TaskScheduleFields({
  form,
  disabled,
}: {
  form: UseFormReturn<TaskFormValues>;
  disabled: boolean;
}) {
  const workspace = useWorkspace();
  const { colors, dark } = useTheme();
  const [picker, setPicker] = useState<'date' | 'time' | null>(null);
  const selectedDate = form.watch('date');
  const time = form.watch('time');
  const selectedParent = form.watch('parentId');
  const dateValue = calendarDate(selectedDate ?? dayKey());
  if (time) {
    const [hours, minutes] = time.split(':').map(Number);
    dateValue.setHours(hours, minutes);
  }
  return (
    <>
      <View className="gap-1">
        <View className="min-h-12 items-start justify-center">
          <Controller
            control={form.control}
            name="projectId"
            render={({ field }) => (
              <SelectField
                label="Project"
                value={field.value ?? ''}
                disabled={disabled || !!selectedParent}
                onChange={(value) => field.onChange(value || null)}
                options={[
                  { value: '', label: 'Someday' },
                  ...workspace.projects
                    .filter(
                      (project) =>
                        !project.archived || project.id === field.value,
                    )
                    .map((project) => ({
                      value: project.id,
                      label: project.name,
                      color:
                        colors[
                          ('project-' + project.color) as keyof typeof colors
                        ],
                    })),
                ]}
              />
            )}
          />
        </View>
        <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
          <ScheduleChip
            icon={CalendarDays}
            label={selectedDate ? taskDateLabel(selectedDate) : 'Schedule'}
            disabled={disabled}
            onPress={() => setPicker('date')}
            accessibilityLabel="Schedule task"
            clearLabel="Remove date and time"
            onClear={
              selectedDate
                ? () => {
                    form.setValue('date', null, { shouldDirty: true });
                    form.setValue('time', null, { shouldDirty: true });
                  }
                : undefined
            }
          />
          {selectedDate && (
            <ScheduleChip
              icon={Clock3}
              label={time ? formatTime(time) : 'Add time'}
              disabled={disabled}
              onPress={() => setPicker('time')}
              accessibilityLabel="Set task time"
              clearLabel="Remove time"
              onClear={
                time
                  ? () => form.setValue('time', null, { shouldDirty: true })
                  : undefined
              }
            />
          )}
        </View>
      </View>
      {picker && (
        <View>
          <DateTimePicker
            accentColor={colors['primary-text']}
            value={dateValue}
            mode={picker}
            themeVariant={dark ? 'dark' : 'light'}
            onDismiss={() => setPicker(null)}
            onValueChange={(_event, value) => {
              setPicker(null);
              if (picker === 'date')
                form.setValue('date', calendarDayKey(value), {
                  shouldDirty: true,
                });
              else
                form.setValue(
                  'time',
                  String(value.getHours()).padStart(2, '0') +
                    ':' +
                    String(value.getMinutes()).padStart(2, '0'),
                  { shouldDirty: true },
                );
            }}
          />
        </View>
      )}
      {form.formState.errors.time && (
        <InlineError message={form.formState.errors.time.message!} />
      )}
    </>
  );
}
