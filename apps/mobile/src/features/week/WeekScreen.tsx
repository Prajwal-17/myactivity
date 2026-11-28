import { useMemo, useState } from 'react';
import { View } from 'react-native';
import {
  dayKey,
  dateLabel,
  shiftDay,
  weekNumber,
  weekStart,
} from '@myactivity/shared/domain/dates';
import { WorkspaceScreen } from '@/components/WorkspaceScreen';
import { Text } from '@/components/ui/text';
import { TaskList } from '@/features/tasks/TaskList';
import { TaskBoard } from '@/features/tasks/TaskBoard';
import { ViewOptions } from '@/features/tasks/ViewOptions';
import { UndoFeedback } from '@/features/tasks/UndoFeedback';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { WeekStrip } from './WeekStrip';

export function WeekScreen() {
  const [selected, setSelected] = useState(dayKey());
  const [board, setBoard] = useState(false);
  const [hideCompleted, setHideCompleted] = useState(false);
  const [undo, setUndo] = useState<(() => void) | null>(null);
  const workspace = useWorkspace();
  const start = weekStart(selected);
  const days = useMemo(
    () => Array.from({ length: 7 }, (_, index) => shiftDay(start, index)),
    [start],
  );
  const tasks = workspace.tasks.filter(
    (task) =>
      !workspace.projects.find((project) => project.id === task.projectId)
        ?.archived,
  );
  return (
    <WorkspaceScreen
      title={'Week ' + weekNumber(selected)}
      date={selected}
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
      actions={
        <View className="flex-row items-center">
          <ViewOptions
            board={board}
            setBoard={setBoard}
            hideCompleted={hideCompleted}
            setHideCompleted={setHideCompleted}
            extraActions={[
              { id: 'previous', title: 'Previous week', icon: 'previous' },
              { id: 'today', title: 'Go to today', icon: 'today' },
              { id: 'next', title: 'Next week', icon: 'next' },
            ]}
            onExtraAction={(action) => {
              setSelected(
                action === 'today'
                  ? dayKey()
                  : shiftDay(selected, action === 'previous' ? -7 : 7),
              );
            }}
          />
        </View>
      }
    >
      <Text className="px-5 pb-3 text-xs text-muted-foreground">
        {dateLabel(days[0])} – {dateLabel(days[6])}, {days[6].slice(0, 4)}
      </Text>
      <WeekStrip days={days} selected={selected} select={setSelected} />
      {board ? (
        <TaskBoard
          columns={days.map((date) => ({
            title: dateLabel(date),
            tasks: tasks.filter(
              (task) => task.date === date && (!hideCompleted || !task.done),
            ),
          }))}
          onUndo={(action) => setUndo(() => action)}
        />
      ) : (
        <TaskList
          tasks={tasks.filter((task) => task.date === selected)}
          grouped
          hideCompleted={hideCompleted}
          hideDate
          emptyTitle="Nothing scheduled"
          emptyMessage="Add a task for this day, or choose another date."
          onUndo={(action) => setUndo(() => action)}
        />
      )}
    </WorkspaceScreen>
  );
}
