export type CopyableTask = {
  title: string;
  notes?: string;
  done: boolean;
  subtasks: { title: string; done: boolean; notes?: string }[];
};

/** Export the current scope as a portable Markdown checklist. */
export function taskClipboardText(
  tasks: CopyableTask[],
  uncheckedOnly = false,
  hideCompletedSubtasks = false,
): string {
  return tasks
    .flatMap((task) => {
      if (uncheckedOnly && task.done) return [];
      const lines = [
        `- [${task.done ? 'x' : ' '}] ${task.title.trim().replace(/\n/g, '\n  ')}`,
      ];
      if (task.notes?.trim())
        lines.push(
          ...task.notes
            .trim()
            .split('\n')
            .map((line) => `  ${line}`),
        );
      for (const subtask of task.subtasks) {
        if ((uncheckedOnly || hideCompletedSubtasks) && subtask.done) continue;
        lines.push(
          `  - [${subtask.done ? 'x' : ' '}] ${subtask.title.trim().replace(/\n/g, '\n    ')}`,
        );
        if (subtask.notes?.trim())
          lines.push(
            ...subtask.notes
              .trim()
              .split('\n')
              .map((line) => `    ${line}`),
          );
      }
      return lines;
    })
    .join('\n');
}
