import { useState } from 'react';
import {
  View,
  Pressable,
  ScrollView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  Flag,
  NotebookPen,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  useReducedMotion,
  withTiming,
  Easing,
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
import { TaskBoard, ViewOptions } from '@/features/tasks/TaskWorkspace';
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
  const days = Array.from({ length: 7 }, (_, index) => shiftDay(start, index));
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
      title={`Week ${weekNumber(selected)}`}
      date={selected}
      actions={
        <View className="gap-1">
          <View className="flex-row flex-wrap items-center justify-between">
            <View className="flex-row">
              <Button
                size="icon"
                variant="ghost"
                accessibilityLabel="Weekly plan"
                onPress={() => openNote('plan')}
              >
                <Flag color={colors.foreground} size={19} />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                accessibilityLabel="Weekly review"
                onPress={() => openNote('review')}
              >
                <NotebookPen color={colors.foreground} size={19} />
              </Button>
            </View>
            <View className="flex-row">
              <ViewOptions
                board={board}
                setBoard={setBoard}
                hideCompleted={hideCompleted}
                setHideCompleted={setHideCompleted}
              />
            </View>
          </View>
          <View className="flex-row items-center justify-between">
            <Button
              size="icon"
              variant="ghost"
              accessibilityLabel="Previous week"
              onPress={() => setSelected(shiftDay(selected, -7))}
            >
              <ChevronLeft size={18} color={colors.foreground} />
            </Button>
            <Button variant="ghost" onPress={() => setSelected(dayKey())}>
              <Text className="text-sm">
                {dateLabel(start)} – {dateLabel(days[6])}
              </Text>
            </Button>
            <Button
              size="icon"
              variant="ghost"
              accessibilityLabel="Next week"
              onPress={() => setSelected(shiftDay(selected, 7))}
            >
              <ChevronRight size={18} color={colors.foreground} />
            </Button>
          </View>
        </View>
      }
    >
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
          onUndo={(action) => setUndo(() => action)}
        />
      )}
      {undo && (
        <View className="absolute bottom-4 left-4 flex-row items-center rounded-xl bg-secondary pl-4">
          <Text className="text-sm">Task updated.</Text>
          <Button
            variant="link"
            disabled={!workspace.online}
            onPress={() => {
              undo();
              setUndo(null);
            }}
          >
            <Text>Undo</Text>
          </Button>
        </View>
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
  const { width } = useWindowDimensions();
  const minimum = Platform.OS === 'android' ? 48 : 44;
  const scrollDays = width - 32 < minimum * 7;
  const translate = useSharedValue(0);
  const reduced = useReducedMotion();
  const { colors } = useTheme();
  function changeWeek(direction: number) {
    select(shiftDay(selected, direction * 7));
  }
  const gesture = Gesture.Pan()
    .enabled(!scrollDays)
    .activeOffsetX([-18, 18])
    .failOffsetY([-16, 16])
    .onUpdate((event) => {
      translate.set(reduced ? 0 : event.translationX * 0.2);
    })
    .onEnd((event) => {
      if (Math.abs(event.translationX) >= 48 || Math.abs(event.velocityX) > 500)
        scheduleOnRN(changeWeek, event.translationX < 0 ? 1 : -1);
      translate.set(
        withTiming(0, {
          duration: reduced ? 0 : 180,
          easing: Easing.bezier(0.23, 1, 0.32, 1),
        }),
      );
    });
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: translate.get() }],
  }));
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        style={style}
        className="mx-4 mb-3 flex-row border-y border-border py-2"
        accessibilityRole="tablist"
      >
        <ScrollView
          horizontal
          scrollEnabled={scrollDays}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1 }}
        >
          {days.map((date) => (
            <Pressable
              key={date}
              className="min-h-14 min-w-0 flex-1 items-center justify-center gap-1 rounded-lg py-2"
              style={{
                minWidth: minimum,
                backgroundColor:
                  selected === date ? colors['primary-soft'] : 'transparent',
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: selected === date }}
              accessibilityLabel={new Intl.DateTimeFormat(undefined, {
                dateStyle: 'full',
                timeZone: 'Asia/Kolkata',
              }).format(dateObject(date))}
              onPress={() => select(date)}
            >
              <Text
                className="text-xs"
                style={{
                  color:
                    selected === date
                      ? colors['primary-text']
                      : colors['muted-foreground'],
                }}
              >
                {new Intl.DateTimeFormat('en', {
                  weekday: 'short',
                  timeZone: 'Asia/Kolkata',
                })
                  .format(dateObject(date))
                  .slice(0, 1)}
              </Text>
              <Text
                className="font-medium text-lg"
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
