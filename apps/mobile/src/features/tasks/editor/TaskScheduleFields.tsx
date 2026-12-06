import { Keyboard, View } from 'react-native';
import type { UseFormReturn } from 'react-hook-form';
import {
  dayKey,
  shiftDay,
  taskDateLabel,
} from '@myactivity/shared/domain/dates';
import { moveToUndatedList } from '@myactivity/shared/domain/task-lists';
import { PickerTrigger } from '@/components/ui/PickerDialog';
import { useWorkspace } from '@/features/workspace/workspace-context';
import {
  TaskDestinationPicker,
  taskDestination,
  taskDestinationLabel,
  type TaskDestination,
} from '../TaskDestinationPicker';
import { TaskWhenPicker } from '../TaskWhenPicker';
import {
  canDeferTask,
  eveningTime,
  taskSchedulePatch,
  type ScheduleChoice,
} from '../task-scheduling';
import type { TaskFormValues } from './use-task-editor';

export type TaskPicker = 'when' | 'move' | null;

export function TaskScheduleFields({
  form,
  disabled,
  showFields,
  panel,
  onPanelChange,
}: {
  form: UseFormReturn<TaskFormValues>;
  disabled: boolean;
  showFields: boolean;
  panel: TaskPicker;
  onPanelChange: (panel: TaskPicker) => void;
}) {
  const { projects } = useWorkspace();
  const [date, time, parentId, projectId, headingId, undatedList] = form.watch([
    'date',
    'time',
    'parentId',
    'projectId',
    'headingId',
    'undatedList',
  ]);
  const today = dayKey();
  const tomorrow = shiftDay(today, 1);
  const destination = taskDestination({ projectId, headingId, undatedList });
  const set = <K extends keyof TaskFormValues>(
    field: K,
    value: TaskFormValues[K],
  ) => form.setValue(field, value as never, { shouldDirty: true });
  const canDefer = canDeferTask({ projectId, parentId });
  const someday = canDefer && !date && undatedList === 'someday';
  const dateLabel =
    date === today
      ? time === eveningTime
        ? 'This evening'
        : 'Today'
      : date === tomorrow
        ? 'Tomorrow'
        : date
          ? taskDateLabel(date)
          : someday
            ? 'Someday'
            : 'No date';

  function open(next: TaskPicker) {
    if (next === 'when') Keyboard.dismiss();
    onPanelChange(next);
  }

  function schedule(choice: ScheduleChoice) {
    const next = taskSchedulePatch({ time }, choice);
    set('date', next.date);
    set('time', next.time);
    if (next.undatedList) set('undatedList', next.undatedList);
  }

  function move(target: TaskDestination) {
    if ('list' in target) {
      const next = moveToUndatedList(target.list);
      set('projectId', next.projectId);
      set('headingId', null);
      set('undatedList', next.undatedList);
      set('date', next.date);
      set('time', next.time);
      set('completedAt', next.completedAt);
    } else {
      set('projectId', target.projectId);
      set('headingId', target.headingId);
      set('undatedList', null);
    }
  }

  return (
    <>
      {showFields && (
        <View className="flex-row flex-wrap items-center gap-2">
          <PickerTrigger
            label="When"
            value={dateLabel}
            disabled={disabled}
            expanded={panel === 'when'}
            onPress={() => open('when')}
          />
          <PickerTrigger
            label="Move"
            value={taskDestinationLabel(destination, projects)}
            disabled={disabled || !!parentId}
            expanded={panel === 'move'}
            onPress={() => open('move')}
          />
        </View>
      )}
      {panel === 'when' && (
        <TaskWhenPicker
          date={date}
          time={time}
          canClear={!!date}
          canDefer={canDefer}
          someday={someday}
          onSelect={schedule}
          onClose={() => onPanelChange(null)}
        />
      )}
      {panel === 'move' && (
        <TaskDestinationPicker
          projects={projects}
          selected={destination}
          onSelect={move}
          onClose={() => onPanelChange(null)}
        />
      )}
    </>
  );
}
