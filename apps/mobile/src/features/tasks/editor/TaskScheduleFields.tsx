import { useState } from 'react';
import { View } from 'react-native';
import type { UseFormReturn } from 'react-hook-form';
import {
  calendarDate,
  calendarDayKey,
  dayKey,
  shiftDay,
  taskDateLabel,
} from '@myactivity/shared/domain/dates';
import DateTimePicker from '@/components/DateTimePicker';
import { SelectField } from '@/components/ui/select-field';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useTheme } from '@/providers/ThemeProvider';
import type { TaskFormValues } from './use-task-editor';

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
  const date = form.watch('date');
  const parent = form.watch('parentId');
  const project = form.watch('projectId');
  const heading = form.watch('headingId');
  const list = form.watch('undatedList');
  const today = dayKey();
  const tomorrow = shiftDay(today, 1);
  const when =
    date === today
      ? 'today'
      : date === tomorrow
        ? 'tomorrow'
        : date
          ? 'selected'
          : 'none';
  const destination = project
    ? `project:${encodeURIComponent(project)}:${encodeURIComponent(heading ?? '')}`
    : `list:${list ?? 'inbox'}`;
  const set = <K extends keyof TaskFormValues>(
    field: K,
    value: TaskFormValues[K],
  ) => form.setValue(field, value as never, { shouldDirty: true });
  return (
    <>
      <View className="flex-row flex-wrap items-center gap-2">
        <SelectField
          label="When"
          value={when}
          disabled={disabled}
          options={[
            { value: 'none', label: 'No date' },
            { value: 'today', label: 'Today' },
            { value: 'tomorrow', label: 'Tomorrow' },
            ...(when === 'selected' && date
              ? [{ value: 'selected', label: taskDateLabel(date) }]
              : []),
            { value: 'calendar', label: 'Choose date…' },
          ]}
          onChange={(value) => {
            if (value === 'calendar') {
              setPickerOpen(true);
              return;
            }
            if (value === 'none') {
              set('date', null);
              set('time', null);
            } else if (value === 'today' || value === 'tomorrow')
              set('date', value === 'today' ? today : tomorrow);
          }}
        />
        <SelectField
          label="Move"
          value={destination}
          disabled={disabled || !!parent}
          options={[
            { value: 'list:inbox', label: 'Inbox' },
            { value: 'list:anytime', label: 'Anytime' },
            { value: 'list:someday', label: 'Someday' },
            ...workspace.projects
              .filter((item) => !item.archived || item.id === project)
              .flatMap((item) => [
                {
                  value: `project:${encodeURIComponent(item.id)}:`,
                  label: item.name,
                },
                ...(item.headings ?? []).map((section) => ({
                  value: `project:${encodeURIComponent(item.id)}:${encodeURIComponent(section.id)}`,
                  label: `${item.name} · ${section.name}`,
                })),
              ]),
          ]}
          onChange={(value) => {
            if (value.startsWith('list:')) {
              const target = value.slice(5) as 'inbox' | 'anytime' | 'someday';
              set('projectId', null);
              set('headingId', null);
              set('undatedList', target === 'inbox' ? null : target);
              set('date', null);
              set('time', null);
              set('completedAt', null);
            } else {
              const [, projectId, headingId] = value.split(':');
              set('projectId', decodeURIComponent(projectId));
              set(
                'headingId',
                headingId ? decodeURIComponent(headingId) : null,
              );
              set('undatedList', null);
            }
          }}
        />
      </View>
      {pickerOpen && (
        <DateTimePicker
          accentColor={colors['primary-text']}
          value={calendarDate(date ?? today)}
          mode="date"
          themeVariant={dark ? 'dark' : 'light'}
          onDismiss={() => setPickerOpen(false)}
          onValueChange={(_event, value) => {
            setPickerOpen(false);
            set('date', calendarDayKey(value));
          }}
        />
      )}
    </>
  );
}
