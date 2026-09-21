import {
  attentionStates,
  colors,
  isDate,
  isWeek,
  type Task,
  type TaskPatch,
} from '@/lib/tasks';
import { fail } from './http';
function textValue(value: unknown, max: number, label: string): string {
  if (typeof value !== 'string' || value.length > max)
    fail(`${label} must be at most ${max} characters.`);
  return value;
}
export function validatePatch(v: Record<string, unknown>): TaskPatch {
  const p: TaskPatch = {};
  if ('title' in v) p.title = textValue(v.title, 500, 'Task title');
  if ('notes' in v) p.notes = textValue(v.notes, 20000, 'Notes');
  if ('color' in v) {
    if (!colors.includes(v.color as never)) fail('Invalid color.');
    p.color = v.color as Task['color'];
  }
  if ('attention' in v) {
    if (!attentionStates.includes(v.attention as never))
      fail('Invalid attention state.');
    p.attention = v.attention as Task['attention'];
  }
  if ('isCommitment' in v) {
    if (typeof v.isCommitment !== 'boolean') fail('Invalid commitment state.');
    p.isCommitment = v.isCommitment;
  }
  if ('dueDate' in v) {
    if (v.dueDate !== null && !isDate(v.dueDate))
      fail('Choose a valid due date.');
    p.dueDate = v.dueDate as string | null;
  }
  if ('snoozedUntil' in v) {
    if (
      v.snoozedUntil !== null &&
      (typeof v.snoozedUntil !== 'string' ||
        v.snoozedUntil.length > 40 ||
        Number.isNaN(Date.parse(v.snoozedUntil)))
    )
      fail('Choose a valid revisit time.');
    p.snoozedUntil = v.snoozedUntil as string | null;
  }
  if ('position' in v) {
    if (
      typeof v.position !== 'number' ||
      !Number.isFinite(v.position) ||
      Math.abs(v.position) > 1e12
    )
      fail('Invalid position.');
    p.position = v.position;
  }
  if ('collapsed' in v) {
    if (v.collapsed !== 0 && v.collapsed !== 1)
      fail('Invalid collapsed state.');
    p.collapsed = v.collapsed;
  }
  if ('assignedDate' in v) {
    if (v.assignedDate !== null && !isDate(v.assignedDate))
      fail('Choose a valid date.');
    p.assignedDate = v.assignedDate as string | null;
  }
  if ('week' in v) {
    if (!isWeek(v.week)) fail('Choose a week beginning on Monday.');
    p.week = v.week;
  }
  if ('parentId' in v) {
    if (
      v.parentId !== null &&
      (typeof v.parentId !== 'string' || v.parentId.length > 80)
    )
      fail('Invalid parent.');
    p.parentId = v.parentId as string | null;
  }
  if ('completed' in v) {
    if (typeof v.completed !== 'boolean') fail('Invalid completion state.');
    p.completed = v.completed;
    if (v.completed) {
      if (!isDate(v.completedDate)) fail('Choose a valid completion date.');
      p.completedDate = v.completedDate;
    }
  }
  return p;
}

const replayFields = [
  'title',
  'notes',
  'week',
  'assignedDate',
  'parentId',
  'color',
  'position',
  'collapsed',
  'attention',
  'isCommitment',
  'dueDate',
  'snoozedUntil',
] as const;
export function patchAlreadyApplied(task: Task, patch: TaskPatch): boolean {
  if (
    replayFields.some((field) => field in patch && task[field] !== patch[field])
  )
    return false;
  if (patch.completed === undefined) return true;
  if (patch.completed !== Boolean(task.completedAt)) return false;
  return !patch.completed || task.completedDate === patch.completedDate;
}
