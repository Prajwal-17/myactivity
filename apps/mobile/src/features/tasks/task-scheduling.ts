import type { Task } from '@myactivity/shared/domain';

export const eveningTime = '18:00';

export type ScheduleChoice =
  | { kind: 'today' | 'evening'; date: string }
  | { kind: 'date'; date: string | null }
  | { kind: 'someday' };

export function canDeferTask(task: Pick<Task, 'projectId' | 'parentId'>) {
  return !task.projectId && !task.parentId;
}

export function taskSchedulePatch(
  task: Pick<Task, 'time'>,
  choice: ScheduleChoice,
): { date: Task['date']; time: Task['time']; undatedList?: 'someday' } {
  if (choice.kind === 'someday')
    return { date: null, time: null, undatedList: 'someday' };
  if (choice.kind === 'evening')
    return { date: choice.date, time: eveningTime };
  const keepTime =
    choice.date && (choice.kind !== 'today' || task.time !== eveningTime);
  return { date: choice.date, time: keepTime ? task.time : null };
}
