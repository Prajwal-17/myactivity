import { useCallback, useMemo, useState } from 'react';
import {
  Platform,
  View,
  Pressable,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Flag, NotebookPen } from 'lucide-react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  useReducedMotion,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import {
  dayKey,
  dateLabel,
  dateObject,
  shiftDay,
  weekNumber,
  weekStart,
} from '@todo/domain/dates';
import { WorkspaceScreen } from '@/components/WorkspaceScreen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { TaskList } from '@/features/tasks/TaskList';
import {
  TaskBoard,
  ViewOptions,
  UndoFeedback,
} from '@/features/tasks/TaskWorkspace';
import { useWorkspace } from '@/providers/WorkspaceProvider';
import { useTheme } from '@/providers/ThemeProvider';

export function WeekScreen() {
  const [selected, setSelected] = useState(dayKey());
  const [board, setBoard] = useState(false);
  const [hideCompleted, setHideCompleted] = useState(false);
  const [undo, setUndo] = useState<(() => void) | null>(null);
  const workspace = useWorkspace();
  const { colors } = useTheme();
  const router = useRouter();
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
  function openNote(type: 'plan' | 'review') {
    router.push({
      pathname: '/week/[weekStart]',
      params: { weekStart: start, type },
    });
  }
  return (
    <WorkspaceScreen
      title={'Week ' + weekNumber(selected)}
      date={selected}
      actions={
        <View className="flex-row items-center">
          {Platform.OS !== 'ios' && (
            <>
              <Button
                size="icon"
                variant="ghost"
                accessibilityLabel="Weekly plan"
                onPress={() => openNote('plan')}
              >
                <Flag
                  color={colors['muted-foreground']}
                  size={18}
                  strokeWidth={1.7}
                />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                accessibilityLabel="Weekly review"
                onPress={() => openNote('review')}
              >
                <NotebookPen
                  color={colors['muted-foreground']}
                  size={18}
                  strokeWidth={1.7}
                />
              </Button>
            </>
          )}
          <ViewOptions
            board={board}
            setBoard={setBoard}
            hideCompleted={hideCompleted}
            setHideCompleted={setHideCompleted}
            extraActions={[
              ...(Platform.OS === 'ios'
                ? [
                    { id: 'plan', title: 'Weekly plan' },
                    { id: 'review', title: 'Weekly review' },
                  ]
                : []),
              { id: 'previous', title: 'Previous week' },
              { id: 'today', title: 'Go to today' },
              { id: 'next', title: 'Next week' },
            ]}
            onExtraAction={(action) => {
              if (action === 'plan' || action === 'review') {
                openNote(action);
                return;
              }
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
      {undo && (
        <UndoFeedback
          onUndo={() => {
            undo();
            setUndo(null);
          }}
        />
      )}
    </WorkspaceScreen>
  );
}

function WeekStrip({
  days,
  selected,
  select,
}: {
  days: string[];
  selected: string;
  select: (value: string) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const scrollDays = width - 32 < 48 * 7 * Math.max(1, fontScale / 1.3);
  const translate = useSharedValue(0);
  const reduced = useReducedMotion();
  const { colors } = useTheme();
  const changeWeek = useCallback(
    (direction: number) => select(shiftDay(selected, direction * 7)),
    [selected, select],
  );
  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!scrollDays)
        .activeOffsetX([-18, 18])
        .failOffsetY([-16, 16])
        .onUpdate((event) => {
          translate.set(reduced ? 0 : event.translationX * 0.2);
        })
        .onEnd((event) => {
          if (
            Math.abs(event.translationX) >= 48 ||
            Math.abs(event.velocityX) > 500
          )
            scheduleOnRN(changeWeek, event.translationX < 0 ? 1 : -1);
          translate.set(
            withSpring(0, { duration: reduced ? 0 : 300, dampingRatio: 1 }),
          );
        }),
    [scrollDays, reduced, changeWeek, translate],
  );
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: translate.get() }],
  }));
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={style} className="mx-4 mb-2 border-y border-border">
        <ScrollView
          horizontal
          scrollEnabled={scrollDays}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1 }}
          accessibilityRole="tablist"
        >
          {days.map((date) => (
            <Pressable
              key={date}
              accessibilityRole="tab"
              accessibilityState={{ selected: selected === date }}
              accessibilityLabel={new Intl.DateTimeFormat(undefined, {
                dateStyle: 'full',
                timeZone: 'Asia/Kolkata',
              }).format(dateObject(date))}
              onPress={() => select(date)}
              className="min-h-16 min-w-12 flex-1 items-center justify-center gap-1 border-b-2 py-2"
              style={({ pressed }) => ({
                borderBottomColor:
                  selected === date ? colors['primary-text'] : 'transparent',
                backgroundColor: pressed ? colors.accent : 'transparent',
              })}
            >
              <Text
                className="text-[11px] font-medium"
                style={{
                  color:
                    selected === date || date === dayKey()
                      ? colors['primary-text']
                      : colors['muted-foreground'],
                }}
              >
                {new Intl.DateTimeFormat('en', {
                  weekday: 'short',
                  timeZone: 'Asia/Kolkata',
                })
                  .format(dateObject(date))
                  .toUpperCase()}
              </Text>
              <Text
                className="text-base font-semibold"
                style={{
                  color:
                    selected === date || date === dayKey()
                      ? colors['primary-text']
                      : colors.foreground,
                }}
              >
                {Number(date.slice(-2))}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </Animated.View>
    </GestureDetector>
  );
}
