import type { Task, TaskSubtask } from '../types';

export function taskListText(tasks: Task[]) {
  function lines(task: Task | TaskSubtask, indent: string): string[] {
    const status = task.cancelledAt ? '-' : task.done ? 'x' : ' ';
    const marker = task.aiAgent ? ' [AI agent]' : '';
    const date = task.date
      ? ` (${task.date}${task.time ? ' ' + task.time : ''})`
      : '';
    return [
      `${indent}- [${status}] ${task.title}${marker}${date}`,
      ...(task.notes
        ? task.notes.split('\n').map((line) => indent + '  ' + line)
        : []),
      ...(task.cancellationReason
        ? [indent + '  Won’t do: ' + task.cancellationReason]
        : []),
    ];
  }
  return tasks
    .flatMap((task) => [
      ...lines(task, ''),
      ...task.subtasks.flatMap((subtask) => lines(subtask, '  ')),
    ])
    .join('\n');
}
