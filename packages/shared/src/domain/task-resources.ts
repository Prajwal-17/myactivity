import type { TaskResource, Task, TaskSubtask } from './types';
import { normalizeSchedule } from './types';
function timestamp(value: string | null) {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function taskView(record: TaskResource): Task {
  const { updatedAt: _updatedAt, ...fields } = record;
  const completedAt = timestamp(record.completedAt);
  const createdAt = Date.parse(record.createdAt);
  return {
    ...normalizeSchedule(fields),
    createdAt: Number.isFinite(createdAt) ? createdAt : Date.now(),
    completedAt,
    done: completedAt !== null,
    subtasks: [],
  };
}

function asSubtask(task: Task): TaskSubtask {
  return {
    id: task.id,
    title: task.title,
    done: task.done,
    notes: task.notes,
    projectId: task.projectId,
    parentId: task.parentId,
    date: task.date,
    time: task.time,
    end_time: task.end_time,
    dayPart: task.dayPart ?? null,
    completedAt: task.completedAt,
    createdAt: task.createdAt,
    position: task.position,
  };
}

export function nestTasks(records: TaskResource[]): Task[] {
  const rows = records.map(taskView);
  const byId = new Map(rows.map((task) => [task.id, task]));
  const roots: Task[] = [];
  for (const task of rows) {
    if (task.parentId) {
      const parent = byId.get(task.parentId);
      if (parent) parent.subtasks.push(asSubtask(task));
      else roots.push(task);
    } else {
      roots.push(task);
    }
  }
  roots.sort((a, b) => a.position - b.position);
  for (const root of roots)
    root.subtasks.sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  return roots;
}

/** A flat server row in the client's view shape — what `rows()` builds from
 *  the nested workspace — so synced deltas can be diffed against local rows. */
export function taskRow(resource: TaskResource): Omit<Task, 'subtasks'> {
  const { subtasks: _subtasks, ...row } = taskView(resource);
  return row;
}
