import { useState } from 'react';
import {
  taskClipboardText,
  type CopyableTask,
} from '@myactivity/shared/domain/task-copy';
import { DropdownMenuItem } from './ui/dropdown-menu';
import { Check, Copy, ListChecks } from './ui/icons';

export function CopyTaskMenuItems({
  tasks,
  hideCompletedSubtasks = false,
}: {
  tasks: CopyableTask[];
  hideCompletedSubtasks?: boolean;
}) {
  const [feedback, setFeedback] = useState('');
  const [copied, setCopied] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  async function copy(uncheckedOnly: boolean) {
    setBusy(true);
    setFeedback('');
    try {
      await navigator.clipboard.writeText(
        taskClipboardText(tasks, uncheckedOnly, hideCompletedSubtasks),
      );
      setCopied(uncheckedOnly);
      setFeedback('Copied to clipboard');
    } catch {
      setCopied(null);
      setFeedback('Could not copy. Allow clipboard access and try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {[false, true].map((uncheckedOnly) => {
        const Icon =
          copied === uncheckedOnly ? Check : uncheckedOnly ? ListChecks : Copy;
        return (
          <DropdownMenuItem
            key={String(uncheckedOnly)}
            className="min-h-9 gap-2.5 px-2.5 max-[760px]:min-h-11"
            disabled={
              busy ||
              !taskClipboardText(tasks, uncheckedOnly, hideCompletedSubtasks)
            }
            onSelect={(event) => {
              event.preventDefault();
              void copy(uncheckedOnly);
            }}
          >
            <Icon className="size-4 text-muted-foreground" />
            {uncheckedOnly ? 'Copy unchecked tasks' : 'Copy full tasks'}
          </DropdownMenuItem>
        );
      })}
      {feedback && (
        <output className="block max-w-52 px-2.5 py-2 text-xs text-muted-foreground">
          {feedback}
        </output>
      )}
    </>
  );
}
