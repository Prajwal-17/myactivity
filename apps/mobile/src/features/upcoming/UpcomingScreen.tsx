import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { CalendarDays } from '@/components/ui/filled-icons';
import {
  calendarDate,
  calendarDayKey,
  dateLabel,
  dayKey,
  shiftDay,
} from '@myactivity/shared/domain/dates';
import {
  matchesTaskList,
  upcomingRange,
} from '@myactivity/shared/domain/task-lists';
import DateTimePicker from '@/components/DateTimePicker';
import { NativeMenu } from '@/components/ui/native-menu';
import { WorkspaceScreen } from '@/components/WorkspaceScreen';
import { Text } from '@/components/ui/text';
import { TaskList } from '@/features/tasks/TaskList';
import { UndoFeedback } from '@/features/tasks/UndoFeedback';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useTheme } from '@/providers/ThemeProvider';

function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = calendarDate(value);
  return !Number.isNaN(date.getTime()) && calendarDayKey(date) === value;
}

export function UpcomingScreen() {
  const params = useLocalSearchParams<{ date?: string; mode?: string }>();
  const [anchor, setAnchor] = useState<string | null>(
    validDate(params.date)
      ? params.date
      : params.mode === 'week'
        ? dayKey()
        : null,
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [undo, setUndo] = useState<(() => void) | null>(null);
  const workspace = useWorkspace();
  const { colors, dark } = useTheme();
  const today = dayKey();
  const { start, end } = upcomingRange(today, anchor);
  const captureDate = anchor ?? shiftDay(today, 1);

  useEffect(() => {
    if (validDate(params.date)) setAnchor(params.date);
    else if (params.mode === 'week') setAnchor(dayKey());
  }, [params.date, params.mode]);

  const tasks = useMemo(() => {
    const archived = new Set(
      workspace.projects
        .filter((project) => project.archived)
        .map((project) => project.id),
    );
    return workspace.tasks
      .filter(
        (task) =>
          (!task.projectId || !archived.has(task.projectId)) &&
          matchesTaskList(task, 'upcoming', today, start, end),
      )
      .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));
  }, [workspace.tasks, workspace.projects, today, start, end]);

  return (
    <WorkspaceScreen
      title="Upcoming"
      hideBack
      titleIcon={<CalendarDays size={17} color={colors['list-upcoming']} />}
      actions={
        <NativeMenu
          label="Upcoming options"
          rounded
          actions={[
            { id: 'week', title: 'Choose a week' },
            { id: 'all', title: 'All upcoming' },
          ]}
          onAction={(id) =>
            id === 'week' ? setPickerOpen(true) : setAnchor(null)
          }
        />
      }
      date={captureDate}
      feedback={
        undo && (
          <UndoFeedback
            onUndo={() => {
              undo();
              setUndo(null);
            }}
          />
        )
      }
    >
      <View className="flex-row items-center px-3 pb-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous week"
          onPress={() => setAnchor(shiftDay(anchor ?? today, -7))}
          className="h-12 w-12 items-center justify-center rounded-lg"
        >
          <ChevronLeft color={colors.foreground} size={20} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Choose a week from calendar"
          onPress={() => setPickerOpen(true)}
          className="min-h-12 flex-1 flex-row items-center justify-center gap-2 px-1"
        >
          <CalendarDays color={colors['muted-foreground']} size={18} />
          <Text className="text-center font-medium" numberOfLines={2}>
            {anchor && end
              ? `${dateLabel(start)} – ${dateLabel(end)}`
              : 'All upcoming'}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next week"
          onPress={() => setAnchor(shiftDay(anchor ?? today, 7))}
          className="h-12 w-12 items-center justify-center rounded-lg"
        >
          <ChevronRight color={colors.foreground} size={20} />
        </Pressable>
      </View>
      {anchor && (
        <Pressable
          accessibilityRole="button"
          onPress={() => setAnchor(null)}
          className="mx-5 min-h-12 items-start justify-center"
        >
          <Text className="font-medium text-primary">All upcoming</Text>
        </Pressable>
      )}
      {pickerOpen && (
        <DateTimePicker
          mode="date"
          value={calendarDate(anchor ?? today)}
          themeVariant={dark ? 'dark' : 'light'}
          accentColor={colors['primary-text']}
          onDismiss={() => setPickerOpen(false)}
          onValueChange={(_event, value) => {
            setPickerOpen(false);
            setAnchor(calendarDayKey(value));
          }}
        />
      )}
      <TaskList
        tasks={tasks}
        dateGrouped
        hideDate
        emptyTitle="Nothing scheduled"
        emptyMessage={
          anchor
            ? 'No tasks scheduled for this week.'
            : 'Your upcoming tasks will appear here.'
        }
        onUndo={(action) => setUndo(() => action)}
      />
    </WorkspaceScreen>
  );
}
