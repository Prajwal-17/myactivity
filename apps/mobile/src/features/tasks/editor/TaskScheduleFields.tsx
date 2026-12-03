import { useState } from 'react';
import { View } from 'react-native';
import { Controller, type UseFormReturn } from 'react-hook-form';
import { CalendarDays } from 'lucide-react-native';
import {
  calendarDate,
  calendarDayKey,
  dayKey,
  taskDateLabel,
} from '@myactivity/shared/domain/dates';
import DateTimePicker from '@/components/DateTimePicker';
import { SelectField } from '@/components/ui/select-field';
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
  const [pickerOpen, setPickerOpen] = useState(false);
  const selectedDate = form.watch('date');
  const selectedParent = form.watch('parentId');
  const dateValue = calendarDate(selectedDate ?? dayKey());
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
                  { value: '', label: 'No project' },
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
            onPress={() => setPickerOpen(true)}
            accessibilityLabel="Schedule task"
            clearLabel="Remove date"
            onClear={
              selectedDate
                ? () => {
                    form.setValue('date', null, { shouldDirty: true });
                    form.setValue('time', null, { shouldDirty: true });
                  }
                : undefined
            }
          />
        </View>
      </View>
      {pickerOpen && (
        <View>
          <DateTimePicker
            accentColor={colors['primary-text']}
            value={dateValue}
            mode="date"
            themeVariant={dark ? 'dark' : 'light'}
            onDismiss={() => setPickerOpen(false)}
            onValueChange={(_event, value) => {
              setPickerOpen(false);
              form.setValue('date', calendarDayKey(value), {
                shouldDirty: true,
              });
            }}
          />
        </View>
      )}
    </>
  );
}
