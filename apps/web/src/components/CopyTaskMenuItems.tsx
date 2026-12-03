import {
  copyTasks,
  type ClipboardTask,
} from '@/src/features/attachments/task-clipboard';
import { taskClipboardText } from '@myactivity/shared/domain/task-copy';
import { DropdownMenuItem } from './ui/dropdown-menu';
import { Copy, ListChecks } from './ui/icons';

export function CopyTaskMenuItems({
  tasks,
  hideCompletedSubtasks = false,
  compact = false,
}: {
  tasks: ClipboardTask[];
  hideCompletedSubtasks?: boolean;
  compact?: boolean;
}) {
  return (compact ? [false] : [false, true]).map((uncheckedOnly) => {
    const Icon = uncheckedOnly ? ListChecks : Copy;
    return (
      <DropdownMenuItem
        key={String(uncheckedOnly)}
        disabled={
          !taskClipboardText(tasks, uncheckedOnly, hideCompletedSubtasks)
        }
        onSelect={() =>
          void copyTasks(tasks, uncheckedOnly, hideCompletedSubtasks)
        }
      >
        <Icon className="text-muted-foreground" />
        {compact
          ? 'Copy tasks'
          : uncheckedOnly
            ? 'Copy unchecked tasks'
            : 'Copy full tasks'}
      </DropdownMenuItem>
    );
  });
}
