import { RRule } from 'rrule';
import { addDays, dayOffset } from './dates';
import {
  type Doc,
  type RepeatRule,
  type Series,
  type Snapshot,
  type Task,
} from './types';
const frequencies = {
  daily: RRule.DAILY,
  weekly: RRule.WEEKLY,
  monthly: RRule.MONTHLY,
  yearly: RRule.YEARLY,
};
const weekdays = [
  RRule.MO,
  RRule.TU,
  RRule.WE,
  RRule.TH,
  RRule.FR,
  RRule.SA,
  RRule.SU,
];
export function resetCheckboxes(doc: Doc): Doc {
  return {
    ...doc,
    ...(doc.type === 'taskItem'
      ? { attrs: { ...doc.attrs, checked: false } }
      : {}),
    ...(doc.content ? { content: doc.content.map(resetCheckboxes) } : {}),
  };
}
export function recurrenceRule(rule: RepeatRule, start: string) {
  return new RRule({
    freq: frequencies[rule.frequency],
    interval: rule.interval,
    dtstart: new Date(start + 'T00:00:00Z'),
    count: rule.count ?? undefined,
    until: rule.endDate ? new Date(rule.endDate + 'T23:59:59Z') : undefined,
    byweekday: rule.weekdays.length
      ? rule.weekdays.map((d) =>
          rule.ordinal !== null && rule.frequency === 'monthly'
            ? weekdays[d].nth(rule.ordinal)
            : weekdays[d],
        )
      : undefined,
    bymonthday: rule.monthDay ?? undefined,
  });
}
export function occurrenceId(seriesId: string, date: string) {
  return `${seriesId}~${date}`;
}
export function occurrence(series: Series, date: string): Task[] {
  const id = occurrenceId(series.id, date);
  const make = (template: Task, child = false): Task => ({
    ...template,
    id: child ? `${id}~${template.id}` : id,
    parentId: child ? id : template.parentId,
    plannedDate: child
      ? template.plannedDate
        ? addDays(date, dayOffset(series.startsOn, template.plannedDate))
        : null
      : date,
    description: resetCheckboxes(template.description),
    status: 'open',
    completedAt: null,
    deletedAt: null,
    superseded: false,
    seriesId: series.id,
    occurrenceDate: date,
    revision: 0,
  });
  const tasks = [
    make(series.template),
    ...series.children.map((t) => make(t, true)),
  ];
  for (const edit of series.edits ?? []) {
    if (date < edit.from) continue;
    const root = tasks[0];
    const patch = { ...edit.patch };
    if (patch.plannedDate)
      patch.plannedDate = addDays(
        date,
        dayOffset(edit.anchor, patch.plannedDate),
      );
    if (patch.plannedDate === null) patch.plannedTime = null;
    if (patch.listId && patch.listId !== root.listId && !('sectionId' in patch))
      patch.sectionId = null;
    Object.assign(root, patch);
    root.description = resetCheckboxes(root.description);
    for (const child of tasks.slice(1)) {
      child.listId = root.listId;
      child.sectionId = root.sectionId;
    }
  }
  return tasks;
}
export function project(
  snapshot: Snapshot,
  start: string,
  end: string,
): Task[] {
  const tasks = new Map(snapshot.tasks.map((t) => [t.id, t]));
  for (const series of snapshot.series) {
    if (series.deletedAt || series.rule.from === 'completion') continue;
    const shifts = (series.edits ?? []).flatMap((e) =>
      e.patch.plannedDate ? [dayOffset(e.anchor, e.patch.plannedDate)] : [],
    );
    const offsets = series.children.flatMap((t) =>
      t.plannedDate ? [dayOffset(series.startsOn, t.plannedDate)] : [],
    );
    const from = addDays(start, -Math.max(0, ...offsets, ...shifts));
    const to = addDays(end, -Math.min(0, ...offsets, ...shifts));
    const dates = recurrenceRule(series.rule, series.startsOn).between(
      new Date(from + 'T00:00:00Z'),
      new Date(to + 'T23:59:59Z'),
      true,
    );
    for (const d of dates) {
      const date = d.toISOString().slice(0, 10);
      if (series.endsBefore && date >= series.endsBefore) continue;
      if (
        snapshot.exceptions.some(
          (e) =>
            !e.deletedAt &&
            e.seriesId === series.id &&
            e.occurrenceDate === date &&
            e.excluded,
        )
      )
        continue;
      for (const task of occurrence(series, date))
        if (!tasks.has(task.id)) tasks.set(task.id, task);
    }
  }
  return [...tasks.values()];
}
export function resolveTask(snapshot: Snapshot, id: string): Task | undefined {
  const existing = snapshot.tasks.find((t) => t.id === id);
  if (existing?.superseded && existing.seriesId) {
    const successor = snapshot.series.find(
      (s) => s.id === existing.seriesId && !s.deletedAt,
    );
    if (successor)
      return resolveTask(
        snapshot,
        existing.parentId !== successor.template.parentId
          ? `${occurrenceId(successor.id, successor.startsOn)}~${existing.id.split('~').at(-1)}`
          : occurrenceId(successor.id, successor.startsOn),
      );
  }
  if (existing) return existing;
  const [seriesId, date] = id.split('~');
  const series = snapshot.series.find((s) => s.id === seriesId && !s.deletedAt);
  if (!series || !date || series.rule.from !== 'scheduled') return;
  return project(snapshot, date, date).find((t) => t.id === id);
}
export function nextCompletionDate(
  series: Series,
  completedDate: string,
): string | null {
  if (series.rule.count !== null && series.generated >= series.rule.count)
    return null;
  const start = completedDate;
  const rule = recurrenceRule({ ...series.rule, count: null }, start);
  const next = rule.after(new Date(start + 'T23:59:59Z'));
  return next ? next.toISOString().slice(0, 10) : null;
}
