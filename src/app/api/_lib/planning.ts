import { z } from 'zod';
import { ApiError } from './http';
import { dayKey, shiftDay, weekStart } from '@/src/lib/dates';
import {
  accomplishmentSchema,
  createPlanSchema,
  curiosityPatchSchema,
  curiositySchema,
  exploreSchema,
  focusSchema,
  movePlanSchema,
  patchPlanSchema,
  resolvePlanSchema,
  reviewSchema,
  dayDistance,
  monthEnd,
  rangeOf,
  rangeSchema,
  shiftRange,
  type PlanningItem,
  type PlanningMonth,
  type PlanningReview,
  type CuriosityItem,
  type ReviewSnapshot,
} from '@/src/features/planning/domain';

type Row = Record<string, unknown>;
const camel = (key: string) =>
  key.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
function resource<T>(row: Row): T {
  const result = Object.fromEntries(
    Object.entries(row)
      .filter(([key]) => key !== 'user_id')
      .map(([key, value]) => [camel(key), value]),
  );
  if ('wasPlanned' in result) result.wasPlanned = Boolean(result.wasPlanned);
  return result as T;
}
const snake = (key: string) =>
  key.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase());
const now = () => new Date().toISOString();
const stale = () =>
  new ApiError(409, 'This plan changed in another tab. Reload and try again.');
export function parse<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success)
    throw new ApiError(
      400,
      result.error.issues[0]?.message ?? 'Invalid planning data.',
    );
  return result.data;
}
async function rows<T>(
  db: D1Database,
  sql: string,
  values: unknown[] = [],
): Promise<T[]> {
  const result = await db
    .prepare(sql)
    .bind(...values)
    .all<Row>();
  return result.results.map((row) => resource<T>(row));
}
export async function findPlan(db: D1Database, owner: string, id: string) {
  const [item] = await rows<PlanningItem>(
    db,
    'SELECT * FROM planning_items WHERE user_id = ? AND id = ?',
    [owner, id],
  );
  if (!item) throw new ApiError(404, 'Plan not found.');
  return item;
}
async function outcomeReference(
  db: D1Database,
  owner: string,
  id?: string | null,
) {
  if (!id) return;
  const item = await findPlan(db, owner, id);
  if (item.kind !== 'outcome' || item.disposition !== 'open')
    throw new ApiError(400, 'Choose an open outcome.');
}
function referenceCondition(owner: string, id?: string | null) {
  return id
    ? {
        sql: "EXISTS (SELECT 1 FROM planning_items WHERE user_id = ? AND id = ? AND kind = 'outcome' AND disposition = 'open')",
        values: [owner, id],
      }
    : { sql: '1', values: [] };
}
const historyPredicate =
  '(original_start <= ? AND original_end >= ? OR intended_start <= ? AND intended_end >= ? OR completed_on BETWEEN ? AND ? OR origin_week_start BETWEEN ? AND ?)';
const windowValues = (start: string, end: string) => [
  end,
  start,
  end,
  start,
  start,
  end,
  start,
  end,
];
export async function listPlans(
  db: D1Database,
  owner: string,
  start: string,
  end: string,
) {
  return rows<PlanningItem>(
    db,
    `SELECT * FROM planning_items WHERE user_id = ? AND ${historyPredicate} ORDER BY position, created_at, id`,
    [owner, ...windowValues(start, end)],
  );
}
export async function findMonth(
  db: D1Database,
  owner: string,
  month: string,
): Promise<PlanningMonth> {
  const [saved] = await rows<PlanningMonth>(
    db,
    'SELECT * FROM planning_months WHERE user_id = ? AND month = ?',
    [owner, month],
  );
  return saved ?? { month, focus: '', originalFocus: '', revision: 0 };
}
type Operation = { action: string; payload: string; result_json: string };
async function operation(db: D1Database, owner: string, id: string) {
  return db
    .prepare(
      'SELECT action, payload, result_json FROM planning_operations WHERE user_id = ? AND operation_id = ?',
    )
    .bind(owner, id)
    .first<Operation>();
}
async function replay(
  db: D1Database,
  owner: string,
  id: string,
  action: string,
  data: unknown,
): Promise<string[] | null> {
  const existing = await operation(db, owner, id);
  if (!existing) return null;
  if (existing.action !== action || existing.payload !== JSON.stringify(data))
    throw new ApiError(409, 'Use a new operation for a different change.');
  return JSON.parse(existing.result_json) as string[];
}
type Mutation = { sql: string; values: unknown[] };
// Claim the operation only when every precondition holds. D1 batch is one
// transaction; a stale source cannot leave an operation or orphan successor.
async function perform(
  db: D1Database,
  owner: string,
  op: string,
  action: string,
  data: unknown,
  ids: string[],
  condition: string,
  conditionValues: unknown[],
  mutations: (guard: string, values: unknown[]) => Mutation[],
) {
  const existing = await replay(db, owner, op, action, data);
  if (existing) return existing;
  const result = JSON.stringify(ids);
  const executionId = crypto.randomUUID();
  const guard =
    'EXISTS (SELECT 1 FROM planning_operations WHERE user_id = ? AND operation_id = ? AND action = ? AND payload = ? AND result_json = ? AND execution_id = ?)';
  const guardValues = [
    owner,
    op,
    action,
    JSON.stringify(data),
    result,
    executionId,
  ];
  const statements = [
    db
      .prepare(
        `INSERT INTO planning_operations (user_id,operation_id,action,payload,result_json,execution_id,created_at) SELECT ?,?,?,?,?,?,? WHERE ${condition} ON CONFLICT DO NOTHING`,
      )
      .bind(...guardValues, now(), ...conditionValues),
    ...mutations(guard, guardValues).map((m) =>
      db.prepare(m.sql).bind(...m.values),
    ),
  ];
  await db.batch(statements);
  const saved = await replay(db, owner, op, action, data);
  if (!saved) throw stale();
  return saved;
}
function insertItem(
  owner: string,
  item: PlanningItem,
  guard: string,
  values: unknown[],
  ignore = false,
): Mutation {
  const object: Row = {
    userId: owner,
    ...item,
    wasPlanned: item.wasPlanned ? 1 : 0,
  };
  return {
    sql: `INSERT ${ignore ? 'OR IGNORE' : ''} INTO planning_items (${Object.keys(object).map(snake).join(',')}) SELECT ${Object.keys(
      object,
    )
      .map(() => '?')
      .join(',')} WHERE ${guard}`,
    values: [...Object.values(object), ...values],
  };
}
function initialItem(
  title: string,
  notes: string,
  kind: PlanningItem['kind'],
  start: string | null,
  end: string | null,
  anchor: PlanningItem['intendedAnchorKind'],
  actual?: string,
): PlanningItem {
  const id = crypto.randomUUID(),
    time = now();
  return {
    id,
    lineageId: id,
    originWeekStart: weekStart(start ?? actual!),
    title,
    notes,
    kind,
    originalTitle: title,
    originalStart: start,
    originalEnd: end,
    originalAnchorKind: anchor,
    intendedStart: start,
    intendedEnd: end,
    intendedAnchorKind: anchor,
    wasPlanned: !!start,
    parentOutcomeId: null,
    position: Date.now(),
    disposition: actual ? 'done' : 'open',
    completedOn: actual ?? null,
    completedAt: actual ? time : null,
    carriedFromId: null,
    carriedToId: null,
    sourceCuriosityId: null,
    sourceTaskId: null,
    sourceKey: null,
    revision: 1,
    createdAt: time,
    updatedAt: time,
  };
}
function revisionCondition(
  item: { id: string; revision: number },
  owner: string,
  open = false,
) {
  return {
    sql: `EXISTS (SELECT 1 FROM planning_items WHERE id = ? AND user_id = ? AND revision = ?${open ? " AND disposition = 'open'" : ''})`,
    values: [item.id, owner, item.revision],
  };
}
export async function createPlan(db: D1Database, owner: string, body: unknown) {
  const data = parse(createPlanSchema, body),
    action = 'create';
  const repeated = await replay(db, owner, data.operationId, action, data);
  if (repeated) return findPlan(db, owner, repeated[0]);
  if (data.kind === 'outcome' && data.parentOutcomeId)
    throw new ApiError(400, 'Only work can support an outcome.');
  await outcomeReference(db, owner, data.parentOutcomeId);
  const item = initialItem(
    data.title,
    data.notes,
    data.kind,
    data.start,
    data.end,
    data.anchorKind,
  );
  item.parentOutcomeId = data.parentOutcomeId ?? null;
  const reference = referenceCondition(owner, data.parentOutcomeId);
  const ids = await perform(
    db,
    owner,
    data.operationId,
    action,
    data,
    [item.id],
    reference.sql,
    reference.values,
    (guard, values) => [insertItem(owner, item, guard, values)],
  );
  return findPlan(db, owner, ids[0]);
}
export async function patchPlan(
  db: D1Database,
  owner: string,
  id: string,
  body: unknown,
) {
  const data = parse(patchPlanSchema, body),
    action = 'patch:' + id;
  const repeated = await replay(db, owner, data.operationId, action, data);
  if (repeated) return findPlan(db, owner, id);
  const item = await findPlan(db, owner, id);
  if (item.revision !== data.expectedRevision) throw stale();
  if (item.disposition === 'rescheduled')
    throw new ApiError(400, 'Edit the active successor.');
  if (data.parentOutcomeId && item.kind !== 'work')
    throw new ApiError(400, 'Only work can support an outcome.');
  await outcomeReference(db, owner, data.parentOutcomeId);
  const { operationId, expectedRevision: _revision, ...patch } = data;
  const fields: Row = {
    ...patch,
    revision: item.revision + 1,
    updatedAt: now(),
  };
  const condition = revisionCondition(item, owner);
  const reference = referenceCondition(owner, data.parentOutcomeId);
  await perform(
    db,
    owner,
    operationId,
    action,
    data,
    [id],
    condition.sql + ' AND ' + reference.sql,
    [...condition.values, ...reference.values],
    (guard, values) => [
      {
        sql: `UPDATE planning_items SET ${Object.keys(fields)
          .map((key) => snake(key) + ' = ?')
          .join(
            ',',
          )} WHERE id = ? AND user_id = ? AND revision = ? AND ${guard}`,
        values: [...Object.values(fields), id, owner, item.revision, ...values],
      },
    ],
  );
  return findPlan(db, owner, id);
}
export async function movePlan(
  db: D1Database,
  owner: string,
  id: string,
  body: unknown,
) {
  const data = parse(movePlanSchema, body),
    action = 'range:' + id;
  const repeated = await replay(db, owner, data.operationId, action, data);
  if (repeated)
    return Promise.all(repeated.map((key) => findPlan(db, owner, key)));
  const item = await findPlan(db, owner, id),
    range = rangeOf(item);
  if (!range || item.disposition !== 'open')
    throw new ApiError(400, 'Only open intentions can move.');
  if (item.revision !== data.expectedRevision) throw stale();
  if (data.action !== 'change-anchor' && data.anchorKind !== range.anchorKind)
    throw new ApiError(400, 'Change the anchor explicitly.');
  if (
    data.action === 'move' &&
    dayDistance(data.start, data.end) !== dayDistance(range.start, range.end)
  )
    throw new ApiError(
      400,
      'Moving preserves the range length. Use resize to change it.',
    );
  if (data.supporting.length && item.kind !== 'outcome')
    throw new ApiError(400, 'Only outcomes have supporting work.');
  if (new Set(data.supporting.map((s) => s.id)).size !== data.supporting.length)
    throw new ApiError(400, 'Choose each supporting box once.');
  const linked =
    item.kind === 'outcome'
      ? await rows<PlanningItem>(
          db,
          "SELECT * FROM planning_items WHERE user_id = ? AND parent_outcome_id = ? AND disposition = 'open'",
          [owner, id],
        )
      : [];
  const selected = [] as PlanningItem[];
  for (const support of data.supporting) {
    const child = linked.find((s) => s.id === support.id);
    if (!child)
      throw new ApiError(400, 'Choose open work supporting this outcome.');
    if (child.revision !== support.expectedRevision) throw stale();
    selected.push(child);
  }
  const offset = dayDistance(range.start, data.start);
  const changes = [item, ...selected].map((source, index) => {
    const next =
      index === 0
        ? { anchorKind: data.anchorKind, start: data.start, end: data.end }
        : shiftRange(rangeOf(source)!, offset);
    parse(rangeSchema, next);
    // Week support stays whole-week anchored when an outcome moves by dates.
    if (next.anchorKind === 'weeks' && weekStart(next.start) !== next.start)
      throw new ApiError(
        400,
        'Whole-week support must shift by complete weeks.',
      );
    const crosses = weekStart(source.intendedStart!) !== weekStart(next.start);
    const successor = crosses
      ? initialItem(
          source.title,
          source.notes,
          source.kind,
          next.start,
          next.end,
          next.anchorKind,
        )
      : null;
    if (successor)
      Object.assign(successor, {
        lineageId: source.lineageId,
        parentOutcomeId: source.parentOutcomeId,
        carriedFromId: source.id,
        sourceCuriosityId: source.sourceCuriosityId,
        position: source.position,
      });
    return { source, next, successor };
  });
  const outcomeId = changes[0].successor?.id ?? id;
  for (const change of changes.slice(1))
    if (change.successor) change.successor.parentOutcomeId = outcomeId;
  const conditions = [
    ...changes.map((c) => revisionCondition(c.source, owner, true)),
    ...linked
      .filter((c) => !selected.some((s) => s.id === c.id))
      .map((c) => revisionCondition(c, owner, true)),
    ...(item.kind === 'outcome'
      ? [
          {
            sql: "(SELECT COUNT(*) FROM planning_items WHERE user_id = ? AND parent_outcome_id = ? AND disposition = 'open') = ?",
            values: [owner, id, linked.length],
          },
        ]
      : []),
  ];
  const ids = changes.map((c) => c.successor?.id ?? c.source.id);
  const saved = await perform(
    db,
    owner,
    data.operationId,
    action,
    data,
    ids,
    conditions.map((c) => c.sql).join(' AND '),
    conditions.flatMap((c) => c.values),
    (guard, values) => {
      const mutations: Mutation[] = [];
      for (const { source, next, successor } of changes) {
        if (successor) {
          mutations.push(insertItem(owner, successor, guard, values));
          mutations.push({
            sql: `UPDATE planning_items SET disposition = 'rescheduled', carried_to_id = ?, revision = revision + 1, updated_at = ? WHERE id = ? AND user_id = ? AND revision = ? AND ${guard}`,
            values: [
              successor.id,
              now(),
              source.id,
              owner,
              source.revision,
              ...values,
            ],
          });
        } else {
          mutations.push({
            sql: `UPDATE planning_items SET intended_anchor_kind = ?, intended_start = ?, intended_end = ?, parent_outcome_id = ?, revision = revision + 1, updated_at = ? WHERE id = ? AND user_id = ? AND revision = ? AND ${guard}`,
            values: [
              next.anchorKind,
              next.start,
              next.end,
              source.id === id ? source.parentOutcomeId : outcomeId,
              now(),
              source.id,
              owner,
              source.revision,
              ...values,
            ],
          });
        }
      }
      if (outcomeId !== id)
        for (const child of linked.filter(
          (c) => !selected.some((s) => s.id === c.id),
        ))
          mutations.push({
            sql: `UPDATE planning_items SET parent_outcome_id = NULL, revision = revision + 1, updated_at = ? WHERE id = ? AND user_id = ? AND revision = ? AND ${guard}`,
            values: [now(), child.id, owner, child.revision, ...values],
          });
      return mutations;
    },
  );
  return Promise.all(saved.map((key) => findPlan(db, owner, key)));
}
export async function resolvePlan(
  db: D1Database,
  owner: string,
  id: string,
  body: unknown,
) {
  const data = parse(resolvePlanSchema, body),
    action = 'resolve:' + id;
  const repeated = await replay(db, owner, data.operationId, action, data);
  if (repeated) return findPlan(db, owner, id);
  const item = await findPlan(db, owner, id);
  if (item.revision !== data.expectedRevision) throw stale();
  if (
    item.disposition === 'rescheduled' ||
    (!item.wasPlanned && data.action !== 'done')
  )
    throw new ApiError(400, 'This historical item cannot be reopened.');
  const disposition =
    data.action === 'done'
      ? 'done'
      : data.action === 'drop'
        ? 'dropped'
        : 'open';
  const condition = revisionCondition(item, owner);
  await perform(
    db,
    owner,
    data.operationId,
    action,
    data,
    [id],
    condition.sql,
    condition.values,
    (guard, values) => [
      {
        sql: `UPDATE planning_items SET disposition = ?, completed_on = ?, completed_at = ?, revision = revision + 1, updated_at = ? WHERE id = ? AND user_id = ? AND revision = ? AND ${guard}`,
        values: [
          disposition,
          disposition === 'done' ? (data.completedOn ?? dayKey()) : null,
          disposition === 'done' ? now() : null,
          now(),
          id,
          owner,
          item.revision,
          ...values,
        ],
      },
    ],
  );
  return findPlan(db, owner, id);
}
export async function addAccomplishment(
  db: D1Database,
  owner: string,
  body: unknown,
) {
  const data = parse(accomplishmentSchema, body),
    action = 'accomplishment';
  const repeated = await replay(db, owner, data.operationId, action, data);
  if (repeated) return findPlan(db, owner, repeated[0]);
  await outcomeReference(db, owner, data.parentOutcomeId);
  let title = data.title,
    completedOn = data.completedOn ?? dayKey();
  const sourceKey = data.sourceTaskId ? 'task:' + data.sourceTaskId : null;
  if (data.sourceTaskId) {
    const task = await db
      .prepare(
        'SELECT title, completed_at FROM tasks WHERE id = ? AND user_id = ?',
      )
      .bind(data.sourceTaskId, owner)
      .first<{ title: string; completed_at: string | null }>();
    if (!task?.completed_at)
      throw new ApiError(400, 'Choose a completed task you own.');
    title = task.title;
    completedOn = dayKey(new Date(task.completed_at));
  }
  const item = initialItem(
    title!,
    data.notes,
    'work',
    null,
    null,
    null,
    completedOn,
  );
  Object.assign(item, {
    parentOutcomeId: data.parentOutcomeId ?? null,
    sourceTaskId: data.sourceTaskId ?? null,
    sourceKey,
  });
  const reference = referenceCondition(owner, data.parentOutcomeId);
  // The source-key uniqueness constraint also protects concurrent imports.
  await perform(
    db,
    owner,
    data.operationId,
    action,
    data,
    [item.id],
    reference.sql,
    reference.values,
    (guard, values) => [
      insertItem(owner, item, guard, values, !!sourceKey),
      ...(sourceKey
        ? [
            {
              sql: `UPDATE planning_operations SET result_json = json_array((SELECT id FROM planning_items WHERE user_id = ? AND source_key = ?)) WHERE user_id = ? AND operation_id = ? AND ${guard}`,
              values: [owner, sourceKey, owner, data.operationId, ...values],
            },
          ]
        : []),
    ],
  );
  const saved = await replay(db, owner, data.operationId, action, data);
  return findPlan(db, owner, saved![0]);
}
export async function saveFocus(
  db: D1Database,
  owner: string,
  month: string,
  body: unknown,
) {
  const data = parse(focusSchema, body),
    action = 'focus:' + month;
  const repeated = await replay(db, owner, data.operationId, action, data);
  if (repeated) return findMonth(db, owner, month);
  const condition =
    'COALESCE((SELECT revision FROM planning_months WHERE user_id = ? AND month = ?), 0) = ?';
  await perform(
    db,
    owner,
    data.operationId,
    action,
    data,
    [month],
    condition,
    [owner, month, data.expectedRevision],
    (guard, values) => [
      {
        sql: `INSERT INTO planning_months (user_id,month,focus,original_focus,revision,created_at,updated_at) SELECT ?,?,?,?,1,?,? WHERE ${guard} ON CONFLICT(user_id,month) DO UPDATE SET focus = excluded.focus, original_focus = CASE WHEN planning_months.original_focus = '' THEN excluded.focus ELSE planning_months.original_focus END, revision = planning_months.revision + 1, updated_at = excluded.updated_at`,
        values: [owner, month, data.focus, data.focus, now(), now(), ...values],
      },
    ],
  );
  return findMonth(db, owner, month);
}
export async function listCuriosity(db: D1Database, owner: string) {
  return rows<CuriosityItem>(
    db,
    'SELECT c.*, (SELECT origin_week_start FROM planning_items p WHERE p.user_id = c.user_id AND p.source_curiosity_id = c.id ORDER BY p.created_at DESC, p.rowid DESC LIMIT 1) AS latest_explored_week FROM curiosity_items c WHERE user_id = ? ORDER BY position, created_at, id',
    [owner],
  );
}
async function findCuriosity(db: D1Database, owner: string, id: string) {
  const [item] = await rows<CuriosityItem>(
    db,
    'SELECT * FROM curiosity_items WHERE user_id = ? AND id = ?',
    [owner, id],
  );
  if (!item) throw new ApiError(404, 'Question not found.');
  return item;
}
export async function createCuriosity(
  db: D1Database,
  owner: string,
  body: unknown,
) {
  const data = parse(curiositySchema, body),
    id = crypto.randomUUID();
  const ids = await perform(
    db,
    owner,
    data.operationId,
    'question',
    data,
    [id],
    '1',
    [],
    (guard, values) => [
      {
        sql: `INSERT INTO curiosity_items (id,user_id,question,notes,position,created_at,updated_at) SELECT ?,?,?,?,?,?,? WHERE ${guard}`,
        values: [
          id,
          owner,
          data.question,
          data.notes,
          Date.now(),
          now(),
          now(),
          ...values,
        ],
      },
    ],
  );
  return findCuriosity(db, owner, ids[0]);
}
export async function patchCuriosity(
  db: D1Database,
  owner: string,
  id: string,
  body: unknown,
) {
  const data = parse(curiosityPatchSchema, body);
  await findCuriosity(db, owner, id);
  const { operationId, archived, ...patch } = data;
  const fields: Row = {
    ...patch,
    ...(archived === undefined ? {} : { archivedAt: archived ? now() : null }),
    updatedAt: now(),
  };
  await perform(
    db,
    owner,
    operationId,
    'question:' + id,
    data,
    [id],
    '1',
    [],
    (guard, values) => [
      {
        sql: `UPDATE curiosity_items SET ${Object.keys(fields)
          .map((key) => snake(key) + ' = ?')
          .join(',')} WHERE user_id = ? AND id = ? AND ${guard}`,
        values: [...Object.values(fields), owner, id, ...values],
      },
    ],
  );
  return findCuriosity(db, owner, id);
}
export async function exploreCuriosity(
  db: D1Database,
  owner: string,
  id: string,
  body: unknown,
) {
  const data = parse(exploreSchema, body),
    action = 'explore:' + id;
  const repeated = await replay(db, owner, data.operationId, action, data);
  if (repeated) return findPlan(db, owner, repeated[0]);
  const question = await findCuriosity(db, owner, id);
  const item = initialItem(
    question.question,
    question.notes,
    'outcome',
    data.weekStart,
    shiftDay(data.weekStart, 6),
    'weeks',
  );
  item.sourceCuriosityId = id;
  const ids = await perform(
    db,
    owner,
    data.operationId,
    action,
    data,
    [item.id],
    '1',
    [],
    (guard, values) => [insertItem(owner, item, guard, values)],
  );
  return findPlan(db, owner, ids[0]);
}
export async function reviewPreview(
  db: D1Database,
  owner: string,
  periodType: 'week' | 'month',
  periodStart: string,
): Promise<ReviewSnapshot> {
  const periodEnd =
    periodType === 'week'
      ? shiftDay(periodStart, 6)
      : monthEnd(periodStart.slice(0, 7));
  const [items, focus, earlierNotes] = await Promise.all([
    listPlans(db, owner, periodStart, periodEnd),
    findMonth(db, owner, periodStart.slice(0, 7)),
    periodType === 'week'
      ? db
          .prepare(
            'SELECT plan, review, updated_at AS updatedAt FROM weekly_notes WHERE user_id = ? AND week_start = ?',
          )
          .bind(owner, periodStart)
          .first<{ plan: string; review: string; updatedAt: string }>()
      : Promise.resolve(null),
  ]);
  return {
    version: 1,
    periodType,
    periodStart,
    periodEnd,
    items,
    focus,
    earlierNotes,
  };
}
export async function listReviews(
  db: D1Database,
  owner: string,
  type: 'week' | 'month',
  start: string,
) {
  const records = await rows<
    Omit<PlanningReview, 'snapshot'> & { snapshotJson: string }
  >(
    db,
    'SELECT * FROM planning_reviews WHERE user_id = ? AND period_type = ? AND period_start = ? ORDER BY revision DESC',
    [owner, type, start],
  );
  return records.map(({ snapshotJson, ...review }) => ({
    ...review,
    snapshot: JSON.parse(snapshotJson) as ReviewSnapshot,
  }));
}
// Ordered fingerprint catches intervening creates and updates, including items
// moving out of the review window. It is evaluated again inside the batch.
const fingerprintSql = (predicate: string) =>
  `COALESCE((SELECT group_concat(id || ':' || revision, '|') FROM (SELECT id, revision FROM planning_items WHERE user_id = ? AND ${predicate} ORDER BY id)), '')`;
export async function saveReview(db: D1Database, owner: string, body: unknown) {
  const data = parse(reviewSchema, body),
    action = 'review:' + data.periodType + ':' + data.periodStart;
  const repeated = await replay(db, owner, data.operationId, action, data);
  if (repeated)
    return (
      await listReviews(db, owner, data.periodType, data.periodStart)
    ).find((r) => r.id === repeated[0])!;
  const snapshot = await reviewPreview(
    db,
    owner,
    data.periodType,
    data.periodStart,
  );
  if (
    data.status === 'closed' &&
    data.periodType === 'week' &&
    snapshot.items.some(
      (item) =>
        item.disposition === 'open' &&
        item.intendedEnd &&
        item.intendedEnd <= snapshot.periodEnd,
    )
  )
    throw new ApiError(
      409,
      'Move or drop the unfinished intentions before saving this review. You can save a draft.',
    );
  const fingerprint = snapshot.items
    .slice()
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((item) => item.id + ':' + item.revision)
    .join('|');
  const condition = `COALESCE((SELECT MAX(revision) FROM planning_reviews WHERE user_id = ? AND period_type = ? AND period_start = ?), 0) = ? AND ${fingerprintSql(historyPredicate)} = ? AND COALESCE((SELECT revision FROM planning_months WHERE user_id = ? AND month = ?),0) = ? AND COALESCE((SELECT updated_at FROM weekly_notes WHERE user_id = ? AND week_start = ?),'') = ?`;
  const id = crypto.randomUUID();
  const conditionValues = [
    owner,
    data.periodType,
    data.periodStart,
    data.expectedRevision,
    owner,
    ...windowValues(snapshot.periodStart, snapshot.periodEnd),
    fingerprint,
    owner,
    data.periodStart.slice(0, 7),
    snapshot.focus?.revision ?? 0,
    owner,
    data.periodStart,
    snapshot.earlierNotes?.updatedAt ?? '',
  ];
  const ids = await perform(
    db,
    owner,
    data.operationId,
    action,
    data,
    [id],
    condition,
    conditionValues,
    (guard, values) => [
      {
        sql: `INSERT INTO planning_reviews (id,user_id,period_type,period_start,status,revision,snapshot_json,progressed,did_not,change,saved_at) SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE ${guard}`,
        values: [
          id,
          owner,
          data.periodType,
          data.periodStart,
          data.status,
          data.expectedRevision + 1,
          JSON.stringify(snapshot),
          data.progressed,
          data.didNot,
          data.change,
          now(),
          ...values,
        ],
      },
    ],
  );
  return (await listReviews(db, owner, data.periodType, data.periodStart)).find(
    (r) => r.id === ids[0],
  )!;
}
