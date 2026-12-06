import { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import * as Crypto from 'expo-crypto';
import { ArrowRight, Trash2, X } from 'lucide-react-native';
import type { Task } from '@myactivity/shared/domain';
import {
  calendarDate,
  calendarDayKey,
  dayKey,
  shiftDay,
} from '@myactivity/shared/domain/dates';
import {
  moveToUndatedList,
  type UndatedTaskList,
} from '@myactivity/shared/domain/task-lists';
import DateTimePicker from '@/components/DateTimePicker';
import { Button } from '@/components/ui/button';
import { NativeMenu } from '@/components/ui/native-menu';
import { SafeAreaView } from '@/components/ui/safe-area';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/providers/ThemeProvider';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { moveTaskHierarchy } from '@myactivity/shared/domain/task-hierarchy';
import { copyTasks } from '@/features/attachments/task-clipboard';
import { shareTasksWithImages } from '@/features/attachments/share-tasks';
import { useAuth } from '@/features/auth/auth-context';

type Props = {
  tasks: Task[];
  selectionBar?: boolean;
  onStartSelection?: () => void;
  onSelectAll?: () => void;
  onClear?: () => void;
  onUndo?: (action: () => void) => void;
  onReorder?: (direction: -1 | 1) => void;
  onAddSubtask?: () => void;
  onNest?: () => void;
  label?: string;
};

/** The same action menu serves a row and a selection. */
export function TaskActions({
  tasks,
  selectionBar = false,
  onSelectAll,
  onStartSelection,
  onClear,
  onUndo,
  onReorder,
  onAddSubtask,
  onNest,
  label,
}: Props) {
  const workspace = useWorkspace();
  const { api, session } = useAuth();
  const [sharing, setSharing] = useState(false);
  const { colors } = useTheme();
  const [panel, setPanel] = useState<'when' | 'move' | null>(null);
  const [calendar, setCalendar] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const ids = new Set(tasks.map((task) => task.id));
  const reopen = tasks.length > 0 && tasks.every((task) => task.done);
  const disabled = !workspace.ready || !tasks.length || sharing;
  async function update(change: (task: Task) => Task, promoteChildren = false) {
    const patches = new Map<
      string,
      { before: Partial<Task>; after: Partial<Task> }
    >();
    const changedFields = [
      'done',
      'completedAt',
      'date',
      'time',
      'projectId',
      'headingId',
      'undatedList',
    ] as const;
    function apply(task: Task) {
      const next = change(task);
      const fields = changedFields.filter((key) => task[key] !== next[key]);
      patches.set(task.id, {
        before: Object.fromEntries(fields.map((key) => [key, task[key]])),
        after: Object.fromEntries(fields.map((key) => [key, next[key]])),
      });
      return next;
    }
    const saved = await workspace.commit((previous) => {
      patches.clear();
      let current = previous.tasks;
      if (promoteChildren) {
        for (const task of tasks) {
          if (!task.parentId || ids.has(task.parentId)) continue;
          current =
            moveTaskHierarchy(
              current,
              { kind: 'subtask', taskId: task.parentId, subtaskId: task.id },
              { kind: 'task', taskId: task.parentId, placement: 'after' },
            ) ?? current;
        }
      }
      return {
        ...previous,
        tasks: current.map((task) => {
          const parent = ids.has(task.id) ? apply(task) : task;
          return {
            ...parent,
            subtasks: parent.subtasks.map((child) => {
              if (!ids.has(child.id)) return child;
              apply({
                ...task,
                ...child,
                parentId: task.id,
                projectId: task.projectId,
                date: child.date ?? null,
                time: child.time ?? null,
                undatedList: child.undatedList ?? null,
                completedAt: child.completedAt ?? null,
                subtasks: [],
              });
              const patch = patches.get(child.id)?.after;
              return {
                ...child,
                ...Object.fromEntries(
                  ['done', 'completedAt', 'date', 'time', 'undatedList']
                    .filter((key) => patch && key in patch)
                    .map((key) => [key, patch![key as keyof Task]]),
                ),
              };
            }),
          };
        }),
      };
    });
    if (!saved) setMessage('Could not update tasks. Try again.');
    else {
      onClear?.();
      // Restore only fields still carrying the value set by this action, so a
      // later edit on another device is not overwritten by Undo.
      if (
        !promoteChildren ||
        tasks.every((task) => !task.parentId || ids.has(task.parentId))
      ) {
        onUndo?.(() => {
          const revert = <T extends Task | Task['subtasks'][number]>(
            item: T,
          ): T => {
            const patch = patches.get(item.id);
            if (!patch) return item;
            return {
              ...item,
              ...Object.fromEntries(
                changedFields
                  .filter(
                    (key) =>
                      key in patch.after && item[key] === patch.after[key],
                  )
                  .map((key) => [key, patch.before[key]]),
              ),
            };
          };
          void workspace.commit((previous) => ({
            ...previous,
            tasks: previous.tasks.map((task) => ({
              ...revert(task),
              subtasks: task.subtasks.map(revert),
            })),
          }));
        });
      }
    }
  }
  function schedule(date: string | null) {
    setPanel(null);
    void update((task) => ({ ...task, date, time: date ? task.time : null }));
  }
  function move(
    destination:
      | { list: UndatedTaskList }
      | { projectId: string; headingId: string | null },
  ) {
    setPanel(null);
    void update(
      (task) => ({
        ...task,
        ...('list' in destination
          ? { ...moveToUndatedList(destination.list), headingId: null }
          : {
              projectId: destination.projectId,
              headingId: destination.headingId,
              undatedList: null,
            }),
      }),
      true,
    );
  }
  async function run(id: string) {
    setMessage(null);
    if (id === 'when' || id === 'move') {
      setPanel(id);
      return;
    }
    if (id === 'nest') {
      onNest?.();
      return;
    }
    if (id === 'subtask') {
      onAddSubtask?.();
      return;
    }
    if (id === 'select') {
      onStartSelection?.();
      return;
    }
    if (id === 'all') {
      onSelectAll?.();
      return;
    }
    if (id === 'up' || id === 'down') {
      onReorder?.(id === 'up' ? -1 : 1);
      return;
    }
    if (id === 'complete') {
      await update((task) => ({
        ...task,
        done: !reopen,
        completedAt: reopen ? null : task.done ? task.completedAt : Date.now(),
      }));
    } else if (id === 'duplicate') {
      const copies = tasks.map((task) => {
        const id = Crypto.randomUUID();
        return {
          ...task,
          id,
          parentId: null,
          title: `${task.title.slice(0, 293)} (copy)`,
          done: false,
          completedAt: null,
          createdAt: Date.now(),
          subtasks: task.subtasks.map((child) => ({
            ...child,
            id: Crypto.randomUUID(),
            parentId: id,
          })),
        };
      });
      const saved = await workspace.commit((previous) => ({
        ...previous,
        tasks: [...previous.tasks, ...copies],
      }));
      if (!saved) setMessage('Could not duplicate tasks. Try again.');
      else onClear?.();
    } else if (id === 'share') {
      if (!session || sharing) return;
      setSharing(true);
      setMessage('Preparing share…');
      try {
        await shareTasksWithImages(tasks, api, session);
        setMessage(null);
      } catch (error) {
        setMessage(
          error instanceof Error
            ? error.message
            : 'Could not share tasks. Try again.',
        );
      } finally {
        setSharing(false);
      }
    } else if (id === 'copy' || id === 'copy-open') {
      try {
        await copyTasks(tasks, id === 'copy-open');
        setMessage('Copied to clipboard.');
      } catch {
        setMessage('Could not copy tasks. Try again.');
      }
    } else if (id === 'trash') {
      const snapshots = workspace.tasks.filter((task) => ids.has(task.id));
      const children = workspace.tasks.flatMap((parent) =>
        ids.has(parent.id)
          ? []
          : parent.subtasks
              .filter((child) => ids.has(child.id))
              .map((child) => ({ parentId: parent.id, child })),
      );
      const saved = await workspace.commit((previous) => ({
        ...previous,
        tasks: previous.tasks
          .filter((task) => !ids.has(task.id))
          .map((task) => ({
            ...task,
            subtasks: task.subtasks.filter((child) => !ids.has(child.id)),
          })),
      }));
      if (!saved) {
        setMessage('Could not move tasks to Trash. Try again.');
        return;
      }
      onClear?.();
      const restoreIds = new Set([
        ...snapshots.flatMap((task) => [
          task.id,
          ...task.subtasks.map((child) => child.id),
        ]),
        ...children.map(({ child }) => child.id),
      ]);
      onUndo?.(() => {
        void workspace.commit(
          (previous) => ({
            ...previous,
            tasks: [
              ...previous.tasks.map((task) => ({
                ...task,
                subtasks: [
                  ...task.subtasks,
                  ...children
                    .filter(
                      (entry) =>
                        entry.parentId === task.id &&
                        !task.subtasks.some(
                          (child) => child.id === entry.child.id,
                        ),
                    )
                    .map((entry) => entry.child),
                ].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)),
              })),
              ...snapshots.filter(
                (item) => !previous.tasks.some((task) => task.id === item.id),
              ),
            ].sort((a, b) => a.position - b.position),
          }),
          undefined,
          restoreIds,
        );
      });
    }
  }
  const actions = [
    {
      id: 'when',
      title: 'When…',
      icon: 'today' as const,
      attributes: { disabled },
    },
    {
      id: 'move',
      title: 'Move…',
      icon: 'next' as const,
      attributes: { disabled },
    },
    {
      id: 'complete',
      title: reopen ? 'Mark as open' : 'Mark as complete',
      icon: 'complete' as const,
      attributes: { disabled },
    },
    { id: 'duplicate', title: 'Duplicate', attributes: { disabled } },
    { id: 'copy', title: 'Copy tasks', attributes: { disabled } },
    {
      id: 'copy-open',
      title: 'Copy unchecked tasks',
      attributes: { disabled },
    },
    ...(Platform.OS === 'android'
      ? [
          {
            id: 'share',
            title: sharing ? 'Preparing share…' : 'Share tasks with images',
            icon: 'share' as const,
            attributes: { disabled: disabled || !session },
          },
        ]
      : []),
    ...(onNest ? [{ id: 'nest', title: 'Move into another task…' }] : []),
    ...(onAddSubtask ? [{ id: 'subtask', title: 'Add subtask' }] : []),
    ...(onStartSelection ? [{ id: 'select', title: 'Select tasks' }] : []),
    ...(onSelectAll ? [{ id: 'all', title: 'Select all visible' }] : []),
    ...(onReorder
      ? [
          { id: 'up', title: 'Move up', icon: 'up' as const },
          { id: 'down', title: 'Move down', icon: 'down' as const },
        ]
      : []),
    {
      id: 'trash',
      title: 'Move to Trash',
      icon: 'delete' as const,
      attributes: { disabled, destructive: true },
    },
  ];
  const option = (text: string, action: () => void, key = text) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      onPress={action}
      className="min-h-12 justify-center px-5"
      style={({ pressed }) => ({
        backgroundColor: pressed ? colors.accent : 'transparent',
      })}
    >
      <Text>{text}</Text>
    </Pressable>
  );
  return (
    <>
      {selectionBar ? (
        <View className="min-h-12 w-full max-w-[440px] flex-row items-center rounded-2xl border border-border bg-card px-1">
          <Button
            variant="ghost"
            className="flex-1 rounded-xl"
            accessibilityLabel="Move selected tasks to Trash"
            disabled={disabled}
            onPress={() => void run('trash')}
          >
            <Trash2 size={19} color={colors.foreground} />
          </Button>
          <Button
            variant="ghost"
            className="flex-1 rounded-xl"
            accessibilityLabel="Move selected tasks"
            disabled={disabled}
            onPress={() => void run('move')}
          >
            <ArrowRight size={20} color={colors.foreground} />
          </Button>
          <View className="flex-1 items-center">
            <NativeMenu
              label="More selection actions"
              actions={actions.filter(
                (action) => action.id !== 'move' && action.id !== 'trash',
              )}
              onAction={(id) => void run(id)}
            />
          </View>
        </View>
      ) : (
        <NativeMenu
          label={label ?? 'Selected task actions'}
          actions={actions}
          onAction={(id) => void run(id)}
        />
      )}
      {message && (
        <Text
          accessibilityRole="alert"
          className="text-xs text-muted-foreground"
        >
          {message}
        </Text>
      )}
      <Modal
        visible={panel !== null}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setPanel(null)}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
          <View className="flex-row items-center justify-between px-5 py-2">
            <Text role="heading" className="font-semibold text-lg">
              {panel === 'when' ? 'When' : 'Move to'}
            </Text>
            <Button
              variant="ghost"
              size="icon"
              accessibilityLabel="Close"
              onPress={() => setPanel(null)}
            >
              <X size={20} color={colors.foreground} />
            </Button>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">
            {panel === 'when' ? (
              <>
                {option('Today', () => schedule(dayKey()))}
                {option('Tomorrow', () => schedule(shiftDay(dayKey(), 1)))}
                {option('Choose date…', () => {
                  setPanel(null);
                  setCalendar(true);
                })}
                {option('Clear date', () => schedule(null))}
              </>
            ) : (
              <>
                {(['inbox', 'anytime', 'someday'] as const).map((list) =>
                  option(list[0].toUpperCase() + list.slice(1), () =>
                    move({ list }),
                  ),
                )}
                {workspace.projects
                  .filter((project) => !project.archived)
                  .map((project) => (
                    <View key={project.id}>
                      {option(
                        project.name,
                        () => move({ projectId: project.id, headingId: null }),
                        project.id,
                      )}
                      {project.headings?.map((heading) =>
                        option(
                          '  ' + heading.name,
                          () =>
                            move({
                              projectId: project.id,
                              headingId: heading.id,
                            }),
                          heading.id,
                        ),
                      )}
                    </View>
                  ))}
              </>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
      {calendar && (
        <DateTimePicker
          value={calendarDate(dayKey())}
          mode="date"
          onDismiss={() => setCalendar(false)}
          onValueChange={(_event, value) => {
            setCalendar(false);
            schedule(calendarDayKey(value));
          }}
        />
      )}
    </>
  );
}
