import { useEffect } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useTaskSelection } from './task-selection';
import { TaskActions } from './TaskActions';
import { findTask } from './task-actions';

export function TaskSelectionBar({
  visibleIds,
  onUndo,
}: {
  visibleIds: string[];
  onUndo?: (undo: () => void) => void;
}) {
  const { active, ids, clear, select } = useTaskSelection();
  const workspace = useWorkspace();
  const { bottom } = useSafeAreaInsets();
  const tasks =
    active && ids.size
      ? visibleIds
          .filter((id) => ids.has(id))
          .flatMap((id) => findTask(workspace, id) ?? [])
      : [];
  useEffect(() => {
    if (!active || tasks.length === ids.size) return;
    if (tasks.length) select(tasks.map((task) => task.id));
    else clear();
  }, [active, clear, ids.size, select, tasks]);
  if (!active) return null;
  return (
    <View
      className="items-center px-4 pt-1"
      style={{ paddingBottom: bottom + 2 }}
    >
      <TaskActions
        selectionBar
        tasks={tasks}
        onClear={clear}
        onSelectAll={() => select(visibleIds)}
        onUndo={onUndo}
      />
    </View>
  );
}
