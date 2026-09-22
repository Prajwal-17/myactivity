import { taskImages, resolveImage } from './images';
import { validDate, validTimezone, today } from './dates';
import {
  nextCompletionDate,
  occurrence,
  occurrenceId,
  resolveTask,
  recurrenceRule,
} from './recurrence';
import {
  base,
  type Base,
  type Change,
  type Command,
  type Doc,
  type Entities,
  type EntityName,
  type Operation,
  type RepeatRule,
  type Snapshot,
  type Task,
  type TaskPatch,
} from './types';
export class DomainError extends Error {}
const assert: (ok: unknown, message: string) => asserts ok = (ok, message) => {
  if (!ok) throw new DomainError(message);
};
const entityNames: EntityName[] = [
  'lists',
  'sections',
  'tasks',
  'series',
  'exceptions',
  'images',
  'preferences',
  'tombstones',
];
export function validateDoc(doc: Doc, depth = 0) {
  assert(doc && typeof doc === 'object' && depth < 30, 'Invalid description.');
  assert(
    [
      'doc',
      'paragraph',
      'heading',
      'text',
      'bulletList',
      'orderedList',
      'listItem',
      'taskList',
      'taskItem',
      'codeBlock',
      'hardBreak',
      'horizontalRule',
      'blockquote',
    ].includes(doc.type),
    'Unsupported description content.',
  );
  assert(
    !doc.text || typeof doc.text === 'string',
    'Invalid description text.',
  );
  for (const mark of doc.marks ?? []) {
    assert(
      ['bold', 'italic', 'strike', 'code', 'link', 'underline'].includes(
        mark.type,
      ),
      'Unsupported text formatting.',
    );
    if (mark.type === 'link')
      assert(
        typeof mark.attrs?.href === 'string' &&
          /^(https?:\/\/|mailto:|\/\?task=)/i.test(mark.attrs.href),
        'Use a web, email, or internal task link.',
      );
  }
  for (const child of doc.content ?? []) validateDoc(child, depth + 1);
}
export function validateRule(rule: RepeatRule) {
  assert(
    ['daily', 'weekly', 'monthly', 'yearly'].includes(rule.frequency),
    'Choose a repeat frequency.',
  );
  assert(
    Number.isInteger(rule.interval) &&
      rule.interval >= 1 &&
      rule.interval <= 999,
    'Repeat interval must be 1–999.',
  );
  assert(
    Array.isArray(rule.weekdays) &&
      rule.weekdays.every((d) => Number.isInteger(d) && d >= 0 && d < 7),
    'Invalid weekdays.',
  );
  assert(
    rule.monthDay === null ||
      (Number.isInteger(rule.monthDay) &&
        rule.monthDay >= 1 &&
        rule.monthDay <= 31),
    'Invalid monthly date.',
  );
  assert(
    rule.ordinal === null || [-1, 1, 2, 3, 4, 5].includes(rule.ordinal),
    'Invalid monthly ordinal.',
  );
  assert(
    rule.ordinal === null ||
      (rule.weekdays.length === 1 && rule.monthDay === null),
    'Choose one weekday for a monthly ordinal.',
  );
  assert(
    rule.endDate === null || validDate(rule.endDate),
    'Invalid repeat end date.',
  );
  assert(
    rule.count === null ||
      (Number.isInteger(rule.count) && rule.count >= 1 && rule.count <= 10000),
    'Repeat count must be 1–10,000.',
  );
  assert(
    rule.from === 'scheduled' || rule.from === 'completion',
    'Invalid recurrence mode.',
  );
}
export function validateSnapshot(s: Snapshot) {
  assert(s.tasks.length <= 50000, 'Task limit reached.');
  for (const key of entityNames)
    for (const value of s[key]) {
      assert(
        typeof value.id === 'string' &&
          /^[a-zA-Z0-9_~.-]{1,220}$/.test(value.id),
        'Invalid identifier.',
      );
      assert(
        Number.isInteger(value.revision) && value.revision >= 0,
        'Invalid revision.',
      );
    }
  for (const list of s.lists.filter((v) => !v.deletedAt)) {
    assert(
      typeof list.name === 'string' &&
        list.name.trim().length > 0 &&
        list.name.length <= 200,
      'Give the list a name.',
    );
    assert(/^#[0-9a-f]{6}$/i.test(list.color), 'Invalid list color.');
    assert(
      ['manual', 'date', 'title', 'created'].includes(list.sort),
      'Invalid sort.',
    );
  }
  for (const section of s.sections.filter((v) => !v.deletedAt)) {
    assert(
      typeof section.name === 'string' &&
        section.name.trim().length > 0 &&
        section.name.length <= 200,
      'Give the section a name.',
    );
    assert(
      s.lists.some((l) => l.id === section.listId && !l.deletedAt),
      'List no longer exists.',
    );
  }
  for (const task of s.tasks.filter((t) => !t.deletedAt)) {
    assert(
      typeof task.title === 'string' &&
        task.title.trim().length > 0 &&
        task.title.length <= 2000,
      'A task needs a title (up to 2,000 characters).',
    );
    assert(
      s.lists.some((l) => l.id === task.listId && !l.deletedAt),
      'List no longer exists.',
    );
    assert(
      !task.sectionId ||
        s.sections.some(
          (l) =>
            l.id === task.sectionId && l.listId === task.listId && !l.deletedAt,
        ),
      'Section does not belong to this list.',
    );
    assert(
      task.plannedDate === null || validDate(task.plannedDate),
      'Choose a valid date.',
    );
    assert(
      task.plannedTime === null ||
        (!!task.plannedDate &&
          /^([01]\d|2[0-3]):[0-5]\d$/.test(task.plannedTime)),
      'A time requires a date.',
    );
    assert(validTimezone(task.timezone), 'Choose a valid IANA timezone.');
    assert(
      ['open', 'completed', 'wont-do'].includes(task.status),
      'Invalid task status.',
    );
    assert(Number.isFinite(task.position), 'Invalid position.');
    validateDoc(task.description);
    if (task.parentId) {
      const parent = s.tasks.find(
        (t) => t.id === task.parentId && !t.deletedAt,
      );
      assert(
        parent && !parent.parentId && parent.id !== task.id,
        'Subtasks support exactly one level.',
      );
      assert(
        parent.listId === task.listId && parent.sectionId === task.sectionId,
        'Subtasks inherit their parent’s list and section.',
      );
      assert(
        !parent.seriesId || parent.seriesId === task.seriesId,
        'A repeating parent controls its subtasks.',
      );
    }
  }
  for (const image of s.images) {
    assert(
      /^v2\/[a-zA-Z0-9_~.-]{1,220}$/.test(image.objectKey) &&
        ['image/jpeg', 'image/png', 'image/webp'].includes(image.mime) &&
        Number.isInteger(image.size) &&
        image.size > 0 &&
        image.size <= 5 * 1024 * 1024,
      'Invalid image metadata.',
    );
  }
  for (const series of s.series.filter((v) => !v.deletedAt))
    validateRule(series.rule);
  const p = s.preferences[0];
  assert(
    p &&
      validTimezone(p.timezone) &&
      [0, 1].includes(p.weekStart) &&
      ['h12', 'h23'].includes(p.hourCycle) &&
      ['date', 'list'].includes(p.groupBy),
    'Invalid preferences.',
  );
}
export function applyCommand(
  original: Snapshot,
  command: Command,
  at: string,
  mutationId: string,
): { snapshot: Snapshot; changes: Change[]; inverse: Change[] } {
  const s = structuredClone(original);
  const put = <K extends EntityName>(entity: K, value: Entities[K]) => {
    const rows = s[entity] as Entities[K][];
    const index = rows.findIndex((r) => r.id === value.id);
    if (index < 0) rows.push(value);
    else rows[index] = value;
  };
  const task = (id: string) => {
    let value = s.tasks.find((t) => t.id === id);
    if (!value) {
      value = resolveTask(s, id);
      assert(value, 'Task no longer exists.');
      const resolved = value;
      const series = s.series.find((v) => v.id === resolved.seriesId);
      if (series && value.occurrenceDate)
        for (const t of occurrence(series, value.occurrenceDate))
          if (!s.tasks.some((existing) => existing.id === t.id))
            s.tasks.push(t);
      value = s.tasks.find((t) => t.id === id)!;
    }
    return value;
  };
  const children = (t: Task) =>
    s.tasks.filter((c) => c.parentId === t.id && !c.deletedAt);
  const move = (t: Task, patch: TaskPatch) => {
    const allowed = [
      'title',
      'description',
      'listId',
      'sectionId',
      'parentId',
      'plannedDate',
      'plannedTime',
      'timezone',
      'position',
    ];
    assert(
      Object.keys(patch).every((k) => allowed.includes(k)),
      'Unsupported task field.',
    );
    if (patch.parentId) {
      assert(
        !children(t).length,
        'Promote the existing subtasks before nesting this task.',
      );
      const parent = task(patch.parentId);
      assert(
        !parent.parentId && parent.id !== t.id && !parent.deletedAt,
        'Subtasks support exactly one level.',
      );
      assert(
        !t.seriesId && !parent.seriesId,
        'Edit recurrence before reparenting a repeating task.',
      );
      patch = { ...patch, listId: parent.listId, sectionId: parent.sectionId };
    }
    if (
      'listId' in patch &&
      patch.listId !== t.listId &&
      !('sectionId' in patch)
    )
      patch = { ...patch, sectionId: null };
    if (patch.plannedDate === null) patch = { ...patch, plannedTime: null };
    Object.assign(t, patch);
    for (const child of children(t)) {
      child.listId = t.listId;
      child.sectionId = t.sectionId;
    }
  };
  switch (command.type) {
    case 'task.create': {
      assert(
        !s.tasks.some((t) => t.id === command.task.id),
        'Task already exists.',
      );
      const t = structuredClone(command.task);
      assert(
        !t.seriesId && !t.deletedAt && t.status === 'open',
        'Invalid new task.',
      );
      if (t.parentId) {
        const parent = task(t.parentId);
        assert(!parent.parentId, 'Subtasks support exactly one level.');
        t.listId = parent.listId;
        t.sectionId = parent.sectionId;
        t.seriesId = parent.seriesId;
        t.occurrenceDate = parent.occurrenceDate;
      }
      s.tasks.push(t);
      break;
    }
    case 'task.patch': {
      for (const id of command.ids) {
        const t = task(id);
        assert(!t.deletedAt, 'Restore this task before editing.');
        const series = s.series.find(
          (v) => v.id === t.seriesId && !v.deletedAt,
        );
        const isSeriesRoot = series && t.parentId === series.template.parentId;
        if (
          series &&
          isSeriesRoot &&
          command.scope &&
          command.scope !== 'one'
        ) {
          assert(
            !('parentId' in command.patch),
            'Remove recurrence before reparenting.',
          );
          const from =
            command.scope === 'future' ? t.occurrenceDate! : series.startsOn;
          series.edits = [
            ...(series.edits ?? []),
            { from, anchor: t.occurrenceDate!, patch: command.patch },
          ];
          // Materialized occurrences retain their IDs and explicit exception fields.
          // Completed history is immutable under a series edit.
          for (const existing of s.tasks.filter(
            (v) =>
              v.seriesId === series.id &&
              v.occurrenceDate! >= from &&
              v.status === 'open' &&
              !v.deletedAt,
          )) {
            const generated = occurrence(series, existing.occurrenceDate!).find(
              (v) => v.id === existing.id,
            );
            if (!generated) continue;
            const exception = s.exceptions.find(
              (e) =>
                e.seriesId === series.id &&
                e.occurrenceDate === existing.occurrenceDate,
            );
            const overrides = exception?.overrides?.[existing.id] ?? [];
            const patch: TaskPatch = {};
            for (const key of Object.keys(
              command.patch,
            ) as (keyof TaskPatch)[]) {
              if (overrides.includes(key)) continue;
              if (
                existing.parentId !== series.template.parentId &&
                !['listId', 'sectionId'].includes(key)
              )
                continue;
              Object.assign(patch, { [key]: generated[key] });
            }
            move(existing, patch);
          }
        } else {
          move(t, command.patch);
          if (series && t.occurrenceDate) {
            const id = `${series.id}~${t.occurrenceDate}`;
            const previous = s.exceptions.find((e) => e.id === id);
            put('exceptions', {
              ...(previous ?? base(id, at)),
              seriesId: series.id,
              occurrenceDate: t.occurrenceDate,
              excluded: previous?.excluded ?? false,
              overrides: {
                ...previous?.overrides,
                [t.id]: [
                  ...new Set([
                    ...(previous?.overrides?.[t.id] ?? []),
                    ...Object.keys(command.patch),
                  ]),
                ],
              },
            });
          }
        }
      }
      break;
    }
    case 'task.status': {
      for (const id of command.ids) {
        const t = task(id);
        assert(!t.deletedAt, 'Restore this task first.');
        const wasOpen = t.status === 'open';
        t.status = command.status;
        t.completedAt = command.status === 'open' ? null : at;
        if (command.status !== 'open')
          for (const child of children(t))
            if (child.status === 'open') {
              child.status = command.status;
              child.completedAt = at;
            }
        const series = s.series.find(
          (v) => v.id === t.seriesId && !v.deletedAt,
        );
        if (
          wasOpen &&
          command.status === 'completed' &&
          series?.rule.from === 'completion' &&
          (!t.parentId || series.template.parentId === t.parentId)
        ) {
          const next = nextCompletionDate(
            series,
            today(t.timezone, new Date(at)),
          );
          if (
            next &&
            !s.tasks.some((v) => v.id === occurrenceId(series.id, next))
          ) {
            s.tasks.push(...occurrence(series, next));
            series.generated++;
          }
        }
      }
      break;
    }
    case 'task.delete':
    case 'task.restore': {
      for (const id of command.ids) {
        const t = task(id),
          removing = command.type === 'task.delete';
        const series = s.series.find((v) => v.id === t.seriesId);
        if (removing && series && command.scope !== 'one' && command.scope) {
          if (command.scope === 'series') series.deletedAt = at;
          else series.endsBefore = t.occurrenceDate;
          for (const existing of s.tasks.filter(
            (v) =>
              v.seriesId === series.id &&
              v.status === 'open' &&
              (command.scope === 'series' ||
                v.occurrenceDate! >= t.occurrenceDate!),
          ))
            existing.deletedAt = at;
        } else {
          const deletedAt = t.deletedAt;
          t.deletedAt = removing ? at : null;
          if (
            !removing &&
            !s.lists.some((l) => l.id === t.listId && !l.deletedAt)
          ) {
            t.listId = 'inbox';
            t.sectionId = null;
          }
          if (
            !removing &&
            t.sectionId &&
            !s.sections.some((v) => v.id === t.sectionId && !v.deletedAt)
          )
            t.sectionId = null;
          for (const child of s.tasks.filter(
            (c) =>
              c.parentId === t.id &&
              (removing ? !c.deletedAt : c.deletedAt === deletedAt),
          )) {
            child.deletedAt = removing ? at : null;
            if (!removing) {
              child.listId = t.listId;
              child.sectionId = t.sectionId;
            }
          }
          if (series && t.occurrenceDate && !t.parentId)
            put('exceptions', {
              ...(s.exceptions.find(
                (e) => e.id === `${series.id}~${t.occurrenceDate}`,
              ) ?? base(`${series.id}~${t.occurrenceDate}`, at)),
              seriesId: series.id,
              occurrenceDate: t.occurrenceDate,
              excluded: removing,
            });
        }
      }
      break;
    }
    case 'task.duplicate': {
      command.ids.forEach((id, i) => {
        const t = task(id),
          newId = command.duplicateId ?? `${mutationId}-${i}`;
        const copy = {
          ...structuredClone(t),
          ...base(newId, at),
          title: t.title + ' (copy)',
          status: 'open' as const,
          completedAt: null,
          seriesId: null,
          occurrenceDate: null,
          parentId: null,
          position: t.position + 0.5,
        };
        s.tasks.push(copy);
        for (const [index, image] of taskImages(s, t.id).entries())
          put('images', {
            ...image,
            ...base(`${newId}-image-${index}`, at),
            taskId: newId,
          });
        for (const [index, child] of children(t).entries()) {
          const childId = `${newId}-${index}`;
          for (const [imageIndex, image] of taskImages(s, child.id).entries())
            put('images', {
              ...image,
              ...base(`${childId}-image-${imageIndex}`, at),
              taskId: childId,
            });
          s.tasks.push({
            ...structuredClone(child),
            ...base(`${newId}-${index}`, at),
            parentId: newId,
            status: 'open',
            completedAt: null,
            seriesId: null,
            occurrenceDate: null,
          });
        }
      });
      break;
    }
    case 'repeat': {
      const t = task(command.id);
      assert(
        !t.parentId || !task(t.parentId).seriesId,
        'A repeating parent controls its subtasks.',
      );
      const childTemplates = children(t).map((c) => structuredClone(c));
      const old = s.series.find((v) => v.id === t.seriesId);
      if (command.rule) validateRule(command.rule);
      if (old && command.scope === 'series' && command.rule) {
        old.rule = command.rule;
        if (command.rule.from === 'completion') {
          old.generated =
            s.tasks.filter(
              (v) =>
                v.seriesId === old.id &&
                v.parentId === old.template.parentId &&
                v.status === 'completed',
            ).length + 1;
        }
        const matching = recurrenceRule(command.rule, old.startsOn);
        for (const existing of s.tasks.filter(
          (v) =>
            v.seriesId === old.id &&
            v.status === 'open' &&
            !v.deletedAt &&
            v.id !== t.id &&
            v.parentId !== t.id,
        )) {
          const explicit = s.exceptions.some(
            (e) =>
              e.seriesId === old.id &&
              e.occurrenceDate === existing.occurrenceDate &&
              Object.keys(e.overrides ?? {}).length,
          );
          const date = new Date(existing.occurrenceDate! + 'T00:00:00Z');
          if (
            !explicit &&
            (command.rule.from === 'completion' ||
              !matching.between(date, date, true).length)
          ) {
            existing.deletedAt = at;
            existing.superseded = true;
          }
        }
        break;
      }
      if (old) {
        if (command.scope === 'series') old.deletedAt = at;
        else old.endsBefore = t.occurrenceDate;
        for (const existing of s.tasks.filter(
          (v) =>
            v.seriesId === old.id &&
            v.status === 'open' &&
            !v.deletedAt &&
            (command.scope === 'series' ||
              v.occurrenceDate! >= t.occurrenceDate!),
        )) {
          existing.deletedAt = at;
          existing.superseded = true;
        }
      }
      if (!command.rule) {
        t.seriesId = null;
        t.occurrenceDate = null;
        t.deletedAt = null;
        t.superseded = false;
        for (const child of childTemplates) {
          const existing = task(child.id);
          existing.seriesId = null;
          existing.occurrenceDate = null;
          existing.deletedAt = null;
          existing.superseded = false;
        }
        break;
      }
      assert(t.plannedDate, 'Choose a date before repeating a task.');
      assert(
        !childTemplates.some((c) => c.seriesId && c.seriesId !== t.seriesId),
        'Remove independent subtask repeats before repeating the parent.',
      );
      const templateImages = [t, ...childTemplates].flatMap((source) =>
        taskImages(s, source.id).map((image) => ({
          ...image,
          id: image.objectKey.slice(3),
          taskId: source.id === t.id ? t.id : source.id.split('~').at(-1)!,
        })),
      );
      const seriesId = `${mutationId}-repeat`;
      const series = {
        ...base(seriesId, at),
        images: templateImages,
        template: { ...t, deletedAt: null, superseded: false },
        children: childTemplates.map((c) => ({
          ...c,
          id: c.id.split('~').at(-1)!,
        })),
        rule: command.rule,
        startsOn: t.plannedDate,
        endsBefore: null,
        generated: 1,
      };
      t.deletedAt = at;
      t.superseded = true;
      t.seriesId = seriesId;
      t.occurrenceDate = series.startsOn;
      for (const child of childTemplates) {
        const existing = task(child.id);
        existing.deletedAt = at;
        existing.superseded = true;
        existing.seriesId = seriesId;
        existing.occurrenceDate = series.startsOn;
      }
      s.series.push(series);
      s.tasks.push(...occurrence(series, series.startsOn));
      if (old) {
        // Carry explicit exceptions forward. Completed occurrences remain under the
        // old identity and are excluded from the successor, preserving history.
        for (const previous of original.tasks.filter(
          (v) =>
            v.seriesId === old.id &&
            v.parentId === old.template.parentId &&
            v.occurrenceDate! >= series.startsOn,
        )) {
          if (previous.status !== 'open')
            put('exceptions', {
              ...base(`${seriesId}~${previous.occurrenceDate}`, at),
              seriesId,
              occurrenceDate: previous.occurrenceDate!,
              excluded: true,
            });
        }
        for (const exception of original.exceptions.filter(
          (e) =>
            e.seriesId === old.id &&
            e.occurrenceDate >= series.startsOn &&
            !e.deletedAt,
        )) {
          const id = `${seriesId}~${exception.occurrenceDate}`;
          const overrides: Record<string, string[]> = {};
          for (const [oldId, fields] of Object.entries(
            exception.overrides ?? {},
          )) {
            const previous = original.tasks.find((v) => v.id === oldId);
            if (!previous || previous.status !== 'open') continue;
            const nextId = oldId.replace(old.id, seriesId);
            overrides[nextId] = fields;
            put('tasks', {
              ...previous,
              ...base(nextId, at),
              seriesId,
              parentId: previous.parentId?.startsWith(old.id)
                ? previous.parentId.replace(old.id, seriesId)
                : previous.parentId,
            });
          }
          put('exceptions', {
            ...exception,
            ...base(id, at),
            seriesId,
            overrides,
          });
        }
      }
      break;
    }
    case 'organization.duplicate': {
      const source = s.lists.find((l) => l.id === command.id && !l.deletedAt);
      assert(source, 'List no longer exists.');
      const listId = `${mutationId}-list`;
      put('lists', {
        ...source,
        ...base(listId, at),
        name: source.name + ' (copy)',
        position: source.position + 0.5,
        archived: false,
      });
      const sections = new Map<string, string>();
      for (const section of original.sections.filter(
        (v) => v.listId === source.id && !v.deletedAt,
      )) {
        const id = `${mutationId}-s${sections.size}`;
        sections.set(section.id, id);
        put('sections', { ...section, ...base(id, at), listId });
      }
      const seriesIds = new Map(
        original.series
          .filter(
            (series) =>
              !series.deletedAt && series.template.listId === source.id,
          )
          .map((series, i) => [series.id, `${mutationId}-r${i}`]),
      );
      const taskIds = new Map(
        original.tasks
          .filter((t) => t.listId === source.id && !t.deletedAt)
          .map((t, i) => [
            t.id,
            t.seriesId &&
            seriesIds.has(t.seriesId) &&
            t.id.startsWith(`${t.seriesId}~`)
              ? t.id.replace(t.seriesId, seriesIds.get(t.seriesId)!)
              : `${mutationId}-t${i}`,
          ]),
      );
      const sectionId = (id: string | null) =>
        id ? (sections.get(id) ?? null) : null;
      for (const previous of original.tasks.filter((t) => taskIds.has(t.id))) {
        put('tasks', {
          ...previous,
          ...base(taskIds.get(previous.id)!, at),
          listId,
          sectionId: sectionId(previous.sectionId),
          parentId: previous.parentId
            ? (taskIds.get(previous.parentId) ?? null)
            : null,
          seriesId: previous.seriesId
            ? (seriesIds.get(previous.seriesId) ?? null)
            : null,
          occurrenceDate:
            previous.seriesId && seriesIds.has(previous.seriesId)
              ? previous.occurrenceDate
              : null,
        });
      }
      for (const previous of original.series.filter((v) =>
        seriesIds.has(v.id),
      )) {
        const id = seriesIds.get(previous.id)!;
        const templateId = `${id}-template`;
        put('series', {
          ...previous,
          ...base(id, at),
          template: {
            ...previous.template,
            id: templateId,
            listId,
            sectionId: sectionId(previous.template.sectionId),
            parentId: previous.template.parentId
              ? (taskIds.get(previous.template.parentId) ?? null)
              : null,
          },
          children: previous.children.map((c) => ({
            ...c,
            listId,
            sectionId: sectionId(c.sectionId),
          })),
          images: previous.images?.map((image) => ({
            ...image,
            taskId:
              image.taskId === previous.template.id ? templateId : image.taskId,
          })),
          edits: previous.edits?.map((e) => ({
            ...e,
            patch: {
              ...e.patch,
              ...('listId' in e.patch ? { listId } : {}),
              ...('sectionId' in e.patch
                ? { sectionId: sectionId(e.patch.sectionId ?? null) }
                : {}),
            },
          })),
        });
      }
      for (const previous of original.exceptions.filter((v) =>
        seriesIds.has(v.seriesId),
      )) {
        const seriesId = seriesIds.get(previous.seriesId)!;
        put('exceptions', {
          ...previous,
          ...base(`${seriesId}~${previous.occurrenceDate}`, at),
          seriesId,
          overrides: Object.fromEntries(
            Object.entries(previous.overrides ?? {}).map(([id, fields]) => [
              id.replace(previous.seriesId, seriesId),
              fields,
            ]),
          ),
        });
      }
      for (const [i, image] of original.images
        .filter((v) => taskIds.has(v.taskId))
        .entries())
        put('images', {
          ...image,
          ...base(
            image.id.includes('~image~') &&
              seriesIds.has(image.id.split('~')[0])
              ? image.id.replace(
                  image.id.split('~')[0],
                  seriesIds.get(image.id.split('~')[0])!,
                )
              : `${mutationId}-i${i}`,
            at,
          ),
          deletedAt: image.deletedAt,
          taskId: taskIds.get(image.taskId)!,
        });
      break;
    }
    case 'organization.put': {
      assert(
        ['lists', 'sections'].includes(command.entity),
        'Invalid organization type.',
      );
      if (command.entity === 'lists') put('lists', command.value);
      else {
        put('sections', command.value);
        for (const t of s.tasks.filter((t) => t.sectionId === command.value.id))
          t.listId = command.value.listId;
        for (const series of s.series) {
          if (series.template.sectionId === command.value.id) {
            series.template.listId = command.value.listId;
            for (const child of series.children)
              child.listId = command.value.listId;
          }
          for (const edit of series.edits ?? [])
            if (edit.patch.sectionId === command.value.id)
              edit.patch.listId = command.value.listId;
        }
      }
      break;
    }
    case 'organization.delete': {
      assert(command.id !== 'inbox', 'Inbox cannot be deleted.');
      const row = s[command.entity].find((v) => v.id === command.id);
      assert(row, 'Item no longer exists.');
      row.deletedAt = at;
      if (command.entity === 'sections') {
        for (const series of s.series) {
          if (series.template.sectionId === row.id)
            series.template.sectionId = null;
          for (const child of series.children)
            if (child.sectionId === row.id) child.sectionId = null;
          for (const edit of series.edits ?? [])
            if (edit.patch.sectionId === row.id) edit.patch.sectionId = null;
        }
      }
      if (command.entity === 'sections')
        for (const t of s.tasks.filter((t) => t.sectionId === row.id))
          t.sectionId = null;
      if (command.entity === 'lists') {
        for (const t of s.tasks.filter(
          (t) => t.listId === row.id && !t.deletedAt,
        ))
          t.deletedAt = at;
        for (const section of s.sections.filter((t) => t.listId === row.id))
          section.deletedAt = at;
        for (const series of s.series.filter(
          (t) => t.template.listId === row.id,
        ))
          series.deletedAt = at;
      }
      break;
    }
    case 'preferences':
      assert(command.value.id === 'owner', 'Invalid preferences.');
      put('preferences', command.value);
      break;
    case 'image.put': {
      const t = task(command.image.taskId);
      assert(!t.deletedAt, 'Restore this task before attaching images.');
      assert(
        command.image.objectKey === `v2/${command.image.id}` &&
          ['image/jpeg', 'image/png', 'image/webp'].includes(
            command.image.mime,
          ) &&
          Number.isInteger(command.image.size) &&
          command.image.size > 0 &&
          command.image.size <= 5 * 1024 * 1024 &&
          typeof command.image.name === 'string' &&
          command.image.name.length <= 500,
        'Invalid image metadata.',
      );
      put('images', command.image);
      break;
    }
    case 'image.delete': {
      const image = resolveImage(s, command.id);
      assert(image, 'Image no longer exists.');
      put('images', { ...image, deletedAt: at });
      break;
    }
    case 'undo':
      for (const change of command.changes) {
        assert(entityNames.includes(change.entity), 'Invalid undo.');
        // A typed union is preserved in the command; all entities share identity and revision.
        const rows: Base[] = s[change.entity];
        const index = rows.findIndex((v) => v.id === change.value.id);
        assert(
          index >= 0 && rows[index].revision === change.expectedRevision,
          'This item changed after that action. Undo is no longer safe.',
        );
        if (index >= 0) rows[index] = structuredClone(change.value);
        else rows.push(structuredClone(change.value));
      }
      break;
    default:
      throw new DomainError('Unsupported operation. Update the app.');
  }
  const changes: Change[] = [],
    inverse: Change[] = [];
  for (const entity of entityNames)
    for (const value of s[entity]) {
      const previous = original[entity].find((v) => v.id === value.id);
      if (JSON.stringify(previous) === JSON.stringify(value)) continue;
      value.revision = (previous?.revision ?? -1) + 1;
      value.updatedAt = at;
      changes.push({
        entity,
        value,
        expectedRevision: previous?.revision ?? null,
      } as Change);
      inverse.push({
        entity,
        value: previous ??
          (entity === 'tasks'
            ? resolveTask(original, value.id)
            : entity === 'images'
              ? resolveImage(original, value.id)
              : undefined) ?? { ...value, deletedAt: at },
        expectedRevision: value.revision,
      } as Change);
    }
  // Soft deletes are the synchronization tombstones; never physically remove user entities.
  for (const change of changes)
    if (change.value.deletedAt && change.entity !== 'tombstones') {
      const tombstone = {
        ...base(`${mutationId}-${change.entity}-${change.value.id}`, at),
        entity: change.entity,
        entityId: change.value.id,
      };
      s.tombstones.push(tombstone);
      changes.push({
        entity: 'tombstones',
        value: tombstone,
        expectedRevision: null,
      });
    }
  validateSnapshot(s);
  return { snapshot: s, changes, inverse };
}
export function prepareOperation(
  snapshot: Snapshot,
  command: Command,
): { operation: Operation; snapshot: Snapshot; inverse: Change[] } {
  const id = crypto.randomUUID(),
    at = new Date().toISOString();
  const result = applyCommand(snapshot, command, at, id);
  return {
    operation: {
      version: 2,
      id,
      at,
      command,
      expected: Object.fromEntries(
        result.changes
          .filter((c) => c.entity !== 'tombstones')
          .map((c) => [`${c.entity}/${c.value.id}`, c.expectedRevision]),
      ),
    },
    snapshot: result.snapshot,
    inverse: result.inverse,
  };
}
export function checkExpected(operation: Operation, changes: Change[]) {
  return changes
    .filter((c) => c.entity !== 'tombstones')
    .every(
      (c) =>
        Object.hasOwn(operation.expected, `${c.entity}/${c.value.id}`) &&
        operation.expected[`${c.entity}/${c.value.id}`] === c.expectedRevision,
    );
}
