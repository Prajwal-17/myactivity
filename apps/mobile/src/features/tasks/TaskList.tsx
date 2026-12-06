import { useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import { View, RefreshControl, type ScrollView } from 'react-native';
import Animated, {
  useAnimatedRef,
  useAnimatedScrollHandler,
  useReducedMotion,
  type SharedValue,
} from 'react-native-reanimated';
import { type SortableGridRenderItemInfo } from 'react-native-sortables';
import type { Task } from '@myactivity/shared/domain';
import {
  calendarDate,
  dayKey,
  shiftDay,
} from '@myactivity/shared/domain/dates';
import { useTaskSelection } from './task-selection';
import { TaskSelectionBar } from './TaskSelectionBar';
import { Text } from '@/components/ui/text';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { TaskRow } from './TaskRow';
import { reorderTaskRows } from './task-actions';
import { ComposerAwareGrid } from './editor/ComposerAwareGrid';
import { ComposerDismissSpace } from './editor/ComposerDismissSpace';

const agendaWeekday = new Intl.DateTimeFormat(undefined, { weekday: 'long' });
const agendaDay = new Intl.DateTimeFormat(undefined, { day: 'numeric' });

function AgendaDateHeading({ date, first }: { date: string; first: boolean }) {
  const day = calendarDate(date);
  const today = dayKey();
  let label = agendaWeekday.format(day);
  if (date === today) label = 'Today';
  else if (date === shiftDay(today, 1)) label = 'Tomorrow';
  else if (date === shiftDay(today, -1)) label = 'Yesterday';

  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={
        label + ', ' + day.toLocaleDateString(undefined, { dateStyle: 'long' })
      }
      className={`flex-row items-center gap-1.5 pl-4 pr-1 pb-1.5 ${first ? 'pt-2' : 'pt-7'}`}
    >
      <Text className="font-semibold text-[26px] tracking-tight tabular-nums">
        {agendaDay.format(day)}
      </Text>
      <View className="min-w-0 flex-1 border-t border-border pt-0.5">
        <Text className="font-semibold text-sm text-muted-foreground">
          {label}
        </Text>
      </View>
    </View>
  );
}

export function TaskList({
  tasks,
  dateGrouped = false,
  hideCompleted = false,
  hideDate = false,
  onUndo,
  emptyTitle = 'No tasks yet',
  emptyMessage = 'Use Add task to capture something for later.',
  expanded: controlledExpanded,
  onExpandedChange,
  headerScrollY,
}: {
  tasks: Task[];
  dateGrouped?: boolean;
  hideCompleted?: boolean;
  hideDate?: boolean;
  onUndo?: (action: () => void) => void;
  emptyTitle?: string;
  emptyMessage?: string;
  expanded?: Set<string>;
  onExpandedChange?: Dispatch<SetStateAction<Set<string>>>;
  headerScrollY?: SharedValue<number>;
}) {
  const workspace = useWorkspace();
  const { active: selecting } = useTaskSelection();
  const [localExpanded, setLocalExpanded] = useState<Set<string>>(new Set());
  const expanded = controlledExpanded ?? localExpanded;
  const setExpanded = onExpandedChange ?? setLocalExpanded;
  const scrollRef = useAnimatedRef<ScrollView>();
  const reduced = useReducedMotion();
  const onScroll = useAnimatedScrollHandler((event) => {
    headerScrollY?.set(Math.max(0, event.contentOffset.y));
  });
  const rows = useMemo(
    () => tasks.filter((task) => !hideCompleted || !task.done),
    [tasks, hideCompleted],
  );
  const visibleIds = rows.flatMap((task) => [
    task.id,
    ...(expanded.has(task.id)
      ? task.subtasks
          .filter((child) => !hideCompleted || !child.done)
          .map((child) => child.id)
      : []),
  ]);
  function reorder(from: number, to: number) {
    if (from === to || to < 0 || to >= rows.length) return;
    const active = rows[from];
    const over = rows[to];
    if (!active || !over) return;
    void workspace.commit(
      (previous) => ({
        ...previous,
        tasks: reorderTaskRows(
          previous.tasks,
          rows.map((task) => task.id),
          active.id,
          over.id,
          dateGrouped ? 'date' : null,
        ),
      }),
      active.id,
    );
  }
  function render({ item, index }: SortableGridRenderItemInfo<Task>) {
    return (
      <View>
        {dateGrouped &&
          item.date &&
          (index === 0 || rows[index - 1]?.date !== item.date) && (
            <AgendaDateHeading date={item.date} first={index === 0} />
          )}
        <TaskRow
          task={item}
          hideDate={hideDate}
          showTime={dateGrouped}
          hideProject={false}
          hideCompleted={hideCompleted}
          hideRowActions
          onUndo={onUndo}
          expanded={expanded.has(item.id)}
          onExpandedChange={(open) =>
            setExpanded((current) => {
              const next = new Set(current);
              if (open) next.add(item.id);
              else next.delete(item.id);
              return next;
            })
          }
          onReorder={(direction) => reorder(index, index + direction)}
        />
      </View>
    );
  }
  return (
    <View style={{ flex: 1 }}>
      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        style={{ flex: 1 }}
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 12,
          paddingBottom: 72,
        }}
        refreshControl={
          <RefreshControl
            refreshing={workspace.loading}
            onRefresh={() => void workspace.refresh()}
          />
        }
        keyboardShouldPersistTaps="handled"
      >
        <ComposerAwareGrid
          data={rows}
          keyExtractor={(task) => task.id}
          renderItem={render}
          columns={1}
          customHandle
          sortEnabled={workspace.ready && !selecting}
          scrollableRef={scrollRef}
          dragActivationDelay={250}
          activeItemScale={1}
          activeItemOpacity={0.65}
          activeItemShadowOpacity={0}
          inactiveItemOpacity={1}
          itemEntering={null}
          itemExiting={null}
          activationAnimationDuration={reduced ? 0 : 140}
          dropAnimationDuration={reduced ? 0 : 200}
          hapticsEnabled
          onDragEnd={({ fromIndex: from, toIndex: to }) => reorder(from, to)}
        />
        {rows.length === 0 && (
          <View className="gap-2 px-4 py-10">
            <Text className="font-medium">
              {hideCompleted && tasks.length ? 'All caught up' : emptyTitle}
            </Text>
            <Text className="text-muted-foreground">
              {hideCompleted && tasks.length
                ? 'Completed tasks are hidden. Change page options to show them.'
                : emptyMessage}
            </Text>
          </View>
        )}
        <ComposerDismissSpace />
      </Animated.ScrollView>
      <TaskSelectionBar visibleIds={visibleIds} onUndo={onUndo} />
    </View>
  );
}
