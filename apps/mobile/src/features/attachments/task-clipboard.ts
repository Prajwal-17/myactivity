import * as Clipboard from 'expo-clipboard';
import {
  taskClipboardText,
  type CopyableTask,
} from '@myactivity/shared/domain/task-copy';

export async function copyTasks(
  tasks: CopyableTask[],
  uncheckedOnly = false,
  hideCompletedSubtasks = false,
) {
  const copied = await Clipboard.setStringAsync(
    taskClipboardText(tasks, uncheckedOnly, hideCompletedSubtasks),
  );
  if (!copied) throw new Error('Could not copy tasks. Please retry.');
}
