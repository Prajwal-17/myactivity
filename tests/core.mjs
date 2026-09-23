import assert from 'node:assert/strict';
import { load } from './load.mjs';
const { applyCommand, prepareOperation, checkExpected } =
  await load('lib/core/engine.ts');
const { emptySnapshot, newTask, base } = await load('lib/core/types.ts');
const { project, recurrenceRule, resetCheckboxes } = await load(
  'lib/core/recurrence.ts',
);
const { zonedInstant, validDate } = await load('lib/core/dates.ts');
const { visibleTasks } = await load('lib/core/views.ts');
let state = emptySnapshot(),
  sequence = 0;
const at = '2026-09-22T10:00:00Z';
function run(command) {
  const r = applyCommand(state, command, at, `test-${++sequence}`);
  state = r.snapshot;
  return r;
}
function create(id, extra = {}) {
  run({ type: 'task.create', task: newTask(id, { id, ...extra }) });
  return state.tasks.find((t) => t.id === id);
}
create('parent', { plannedDate: '2026-09-22' });
create('child', { parentId: 'parent', plannedDate: '2026-09-23' });
create('independent', { parentId: 'parent' });
run({ type: 'task.status', ids: ['independent'], status: 'completed' });
const completed = run({
  type: 'task.status',
  ids: ['parent'],
  status: 'completed',
});
assert.equal(state.tasks.filter((t) => t.status === 'completed').length, 3);
run({ type: 'undo', changes: completed.inverse });
assert.equal(state.tasks.find((t) => t.id === 'parent').status, 'open');
assert.equal(state.tasks.find((t) => t.id === 'child').status, 'open');
assert.equal(
  state.tasks.find((t) => t.id === 'independent').status,
  'completed',
);
run({ type: 'task.status', ids: ['child'], status: 'completed' });
assert.equal(state.tasks[0].status, 'open');
run({ type: 'task.status', ids: ['parent'], status: 'completed' });
run({ type: 'task.status', ids: ['parent'], status: 'open' });
assert.equal(state.tasks.find((t) => t.id === 'child').status, 'completed');
assert.throws(() => create('grandchild', { parentId: 'child' }), /one level/);
run({
  type: 'task.patch',
  ids: ['parent'],
  patch: { plannedDate: '2026-09-25' },
});
assert.equal(
  state.tasks.find((t) => t.id === 'child').plannedDate,
  '2026-09-23',
);
assert.throws(() => create('invalid-time', { plannedTime: '12:00' }));
const doc = {
  type: 'doc',
  content: [
    {
      type: 'taskList',
      content: [
        {
          type: 'taskItem',
          attrs: { checked: true },
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Document only' }],
            },
          ],
        },
      ],
    },
  ],
};
const before = state.tasks.length;
run({ type: 'task.patch', ids: ['parent'], patch: { description: doc } });
assert.equal(state.tasks.length, before);
assert.equal(resetCheckboxes(doc).content[0].content[0].attrs.checked, false);
run({
  type: 'organization.put',
  entity: 'lists',
  value: {
    ...base('work'),
    name: 'Work',
    position: 1,
    color: '#6699ee',
    icon: 'briefcase',
    archived: false,
    showCompleted: false,
    sort: 'manual',
  },
});
run({
  type: 'organization.put',
  entity: 'sections',
  value: {
    ...base('section'),
    name: 'Planning',
    listId: 'work',
    position: 1,
    collapsed: false,
  },
});
run({
  type: 'task.patch',
  ids: ['parent'],
  patch: { listId: 'work', sectionId: 'section' },
});
assert(state.tasks.every((t) => t.listId === 'work'));
run({ type: 'task.patch', ids: ['child'], patch: { parentId: null } });
assert.equal(state.tasks.find((t) => t.id === 'child').parentId, null);
run({ type: 'task.patch', ids: ['child'], patch: { parentId: 'parent' } });
assert.equal(state.tasks.find((t) => t.id === 'child').sectionId, 'section');
run({ type: 'task.delete', ids: ['parent'] });
assert(state.tasks.every((t) => t.deletedAt));
run({ type: 'task.restore', ids: ['parent'] });
assert(state.tasks.every((t) => !t.deletedAt));
const daily = {
  frequency: 'daily',
  interval: 1,
  weekdays: [],
  monthDay: null,
  ordinal: null,
  endDate: null,
  count: 3,
  from: 'scheduled',
};
state = emptySnapshot();
create('repeat-me', { plannedDate: '2026-09-22', description: doc });
create('repeat-child', { parentId: 'repeat-me', plannedDate: '2026-09-23' });
run({ type: 'repeat', id: 'repeat-me', rule: daily });
const projected = project(state, '2026-09-22', '2026-09-30').filter(
  (t) => !t.deletedAt,
);
assert.equal(projected.filter((t) => !t.parentId).length, 3);
assert.equal(projected.filter((t) => t.parentId).length, 3);
assert.equal(
  projected[0].description.content[0].content[0].attrs.checked,
  false,
);
const occurrence = projected.find(
  (t) => !t.parentId && t.plannedDate === '2026-09-23',
);
run({
  type: 'task.patch',
  ids: [occurrence.id],
  patch: { title: 'One exception' },
  scope: 'one',
});
assert.equal(
  project(state, '2026-09-22', '2026-09-30').filter(
    (t) => t.title === 'One exception',
  ).length,
  1,
);
run({ type: 'task.delete', ids: [occurrence.id], scope: 'one' });
assert(
  !project(state, '2026-09-23', '2026-09-23').some(
    (t) => t.id === occurrence.id && !t.deletedAt,
  ),
);
run({ type: 'task.restore', ids: [occurrence.id] });
assert(
  project(state, '2026-09-23', '2026-09-23').some(
    (t) => t.id === occurrence.id && !t.deletedAt,
  ),
);
const list = visibleTasks(state, 'next7', '2026-09-22');
assert.equal(new Set(list.map((t) => t.id)).size, list.length);
const monthly = recurrenceRule(
  { ...daily, frequency: 'monthly', monthDay: 31, count: 4 },
  '2026-01-31',
)
  .all()
  .map((d) => d.toISOString().slice(0, 10));
assert.deepEqual(monthly, [
  '2026-01-31',
  '2026-03-31',
  '2026-05-31',
  '2026-07-31',
]);
const leap = recurrenceRule(
  { ...daily, frequency: 'yearly', count: 3 },
  '2024-02-29',
)
  .all()
  .map((d) => d.toISOString().slice(0, 10));
assert.deepEqual(leap, ['2024-02-29', '2028-02-29', '2032-02-29']);
assert.equal(
  zonedInstant('2026-03-07', '09:00', 'America/New_York').toISOString(),
  '2026-03-07T14:00:00.000Z',
);
assert.equal(
  zonedInstant('2026-03-08', '09:00', 'America/New_York').toISOString(),
  '2026-03-08T13:00:00.000Z',
);
assert.equal(validDate('2026-02-31'), false);
state = emptySnapshot();
create('after-completion', { plannedDate: '2026-09-20' });
run({
  type: 'repeat',
  id: 'after-completion',
  rule: { ...daily, from: 'completion', count: 2 },
});
const first = state.tasks.find((t) => !t.deletedAt);
assert.equal(
  project(state, '2026-09-20', '2026-10-20').filter((t) => !t.deletedAt).length,
  1,
);
run({ type: 'task.status', ids: [first.id], status: 'completed' });
assert.equal(state.tasks.filter((t) => !t.deletedAt).length, 2);
const second = state.tasks.find((t) => !t.deletedAt && t.status === 'open');
run({ type: 'task.status', ids: [second.id], status: 'completed' });
assert.equal(state.tasks.filter((t) => !t.deletedAt).length, 2);
const op = prepareOperation(state, {
  type: 'task.patch',
  ids: [first.id],
  patch: { title: 'local' },
});
run({ type: 'task.patch', ids: [first.id], patch: { title: 'remote' } });
assert.equal(
  checkExpected(
    op.operation,
    applyCommand(state, op.operation.command, op.operation.at, op.operation.id)
      .changes,
  ),
  false,
);
console.log(
  'Core: CRUD, descriptions, one-level subtasks, parent completion/undo, recurrence, month ends, leap years, DST and conflicts passed.',
);
// Stable scheduled identities survive future/series edits and explicit exceptions.
state = emptySnapshot();
create('scoped', { plannedDate: '2026-09-22' });
create('scoped-child', { parentId: 'scoped', plannedDate: '2026-09-23' });
run({ type: 'repeat', id: 'scoped', rule: { ...daily, count: 5 } });
let roots = project(state, '2026-09-22', '2026-09-30').filter(
  (t) => !t.parentId && !t.deletedAt,
);
const ids = roots.map((t) => t.id);
const exceptional = roots.find((t) => t.plannedDate === '2026-09-24');
run({
  type: 'task.patch',
  ids: [exceptional.id],
  patch: { title: 'Explicit exception' },
  scope: 'one',
});
run({ type: 'task.status', ids: [roots[0].id], status: 'completed' });
run({
  type: 'task.patch',
  ids: [roots[1].id],
  patch: { title: 'Future title' },
  scope: 'future',
});
roots = project(state, '2026-09-22', '2026-09-30').filter(
  (t) => !t.parentId && !t.deletedAt,
);
assert.deepEqual(new Set(roots.map((t) => t.id)), new Set(ids));
assert.equal(
  roots.find((t) => t.id === exceptional.id).title,
  'Explicit exception',
);
assert.equal(roots.find((t) => t.id === ids[0]).title, 'scoped');
assert.equal(roots.find((t) => t.id === ids[1]).title, 'Future title');
run({
  type: 'task.patch',
  ids: [ids[1]],
  patch: { plannedDate: '2026-09-25' },
  scope: 'future',
});
roots = project(state, '2026-09-22', '2026-10-01').filter(
  (t) => !t.parentId && !t.deletedAt,
);
assert.equal(roots.find((t) => t.id === ids[1]).plannedDate, '2026-09-25');
assert.equal(roots.find((t) => t.id === ids[4]).plannedDate, '2026-09-28');
run({
  type: 'repeat',
  id: ids[1],
  rule: { ...daily, interval: 2, count: 3 },
  scope: 'future',
});
const successor = state.series.at(-1);
assert.equal(successor.children.length, 1);
assert(
  state.tasks.some(
    (t) => t.id === ids[0] && t.status === 'completed' && !t.deletedAt,
  ),
);
const weekdays = recurrenceRule(
  { ...daily, frequency: 'weekly', weekdays: [0, 2, 4], count: 4 },
  '2026-09-21',
)
  .all()
  .map((d) => d.toISOString().slice(0, 10));
assert.deepEqual(weekdays, [
  '2026-09-21',
  '2026-09-23',
  '2026-09-25',
  '2026-09-28',
]);
const ordinal = recurrenceRule(
  { ...daily, frequency: 'monthly', weekdays: [0], ordinal: -1, count: 3 },
  '2026-09-01',
)
  .all()
  .map((d) => d.toISOString().slice(0, 10));
assert.deepEqual(ordinal, ['2026-09-28', '2026-10-26', '2026-11-30']);
assert.equal(
  recurrenceRule(
    { ...daily, count: null, endDate: '2026-09-24' },
    '2026-09-22',
  ).all().length,
  3,
);
assert.equal(
  recurrenceRule({ ...daily, interval: 2, count: 3 }, '2026-09-22')
    .all()[2]
    .toISOString()
    .slice(0, 10),
  '2026-09-26',
);
state = emptySnapshot();
create('independent-parent');
create('independent-repeat', {
  parentId: 'independent-parent',
  plannedDate: '2026-09-22',
});
run({ type: 'repeat', id: 'independent-repeat', rule: daily });
assert.equal(
  project(state, '2026-09-22', '2026-09-25').filter(
    (t) => t.parentId === 'independent-parent' && !t.deletedAt,
  ).length,
  3,
);
console.log(
  'Additional recurrence: scoped edits preserve IDs/history/exceptions; selected weekdays, last weekday, intervals, end dates and independent subtasks passed.',
);

// Image templates stay private, persist across recurrence, and delete per occurrence.
const { taskImages, resolveImage } = await load('lib/core/images.ts');
const { resolveTask } = await load('lib/core/recurrence.ts');
state = emptySnapshot();
create('photo-parent', { plannedDate: '2026-09-22' });
create('photo-child', { parentId: 'photo-parent' });
for (const taskId of ['photo-parent', 'photo-child'])
  run({
    type: 'image.put',
    image: {
      ...base(`${taskId}-image`),
      taskId,
      name: 'photo.png',
      mime: 'image/png',
      size: 10,
      objectKey: `v2/${taskId}-image`,
    },
  });
run({
  type: 'task.duplicate',
  ids: ['photo-parent'],
  duplicateId: 'photo-copy',
});
assert.equal(taskImages(state, 'photo-copy-0').length, 1);
run({ type: 'repeat', id: 'photo-parent', rule: { ...daily, count: 3 } });
const imageSeries = state.series.at(-1);
const occurrenceRoot = `${imageSeries.id}~2026-09-23`;
const occurrenceChild = `${occurrenceRoot}~photo-child`;
assert.equal(taskImages(state, occurrenceRoot).length, 1);
assert.equal(taskImages(state, occurrenceChild).length, 1);
assert.equal(
  resolveTask(state, 'photo-child').id,
  `${imageSeries.id}~2026-09-22~photo-child`,
);
const projectedImage = taskImages(state, occurrenceRoot)[0];
assert.equal(
  resolveImage(state, projectedImage.id).objectKey,
  'v2/photo-parent-image',
);
const removedImage = run({ type: 'image.delete', id: projectedImage.id });
assert.equal(taskImages(state, occurrenceRoot).length, 0);
assert.equal(taskImages(state, `${imageSeries.id}~2026-09-24`).length, 1);
run({ type: 'undo', changes: removedImage.inverse });
assert.equal(taskImages(state, occurrenceRoot).length, 1);
run({ type: 'organization.duplicate', id: 'inbox' });
const copiedList = state.lists.at(-1);
const copiedSeries = state.series.at(-1);
assert.notEqual(copiedSeries.id, imageSeries.id);
assert.equal(copiedSeries.template.listId, copiedList.id);
const copiedTasks = project(state, '2026-09-22', '2026-09-24').filter(
  (t) => !t.deletedAt && t.seriesId === copiedSeries.id,
);
assert.equal(copiedTasks.length, 6);
assert(copiedTasks.every((t) => t.listId === copiedList.id));
assert.equal(taskImages(state, `${copiedSeries.id}~2026-09-24`).length, 1);
state = emptySnapshot();
create('trash-parent');
create('trash-child', { parentId: 'trash-parent' });
run({ type: 'task.delete', ids: ['trash-child'] });
assert(
  !visibleTasks(state, 'inbox', '2026-09-22').some(
    (t) => t.id === 'trash-child',
  ),
);
console.log(
  'Attachments: subtask duplication, recurrence templates, per-occurrence deletion/Undo and recurring list duplication passed.',
);

state = emptySnapshot();
create('undo-projection', { plannedDate: '2026-09-22' });
run({ type: 'repeat', id: 'undo-projection', rule: { ...daily, count: 3 } });
const projectedId = `${state.series[0].id}~2026-09-23`;
const completedProjection = run({
  type: 'task.status',
  ids: [projectedId],
  status: 'completed',
});
run({ type: 'undo', changes: completedProjection.inverse });
assert.equal(resolveTask(state, projectedId).status, 'open');
assert.equal(resolveTask(state, projectedId).deletedAt, null);

// Organization edits, archive visibility, sorting and bulk changes share the same engine.
const { sortTasks } = await load('lib/core/views.ts');
state = emptySnapshot();
run({
  type: 'organization.put',
  entity: 'lists',
  value: { ...state.lists[0], ...base('checks-list'), name: 'Checks' },
});
run({
  type: 'organization.put',
  entity: 'sections',
  value: {
    ...base('checks-section'),
    listId: 'checks-list',
    name: 'First',
    collapsed: false,
    position: 1,
  },
});
create('Zulu', {
  listId: 'checks-list',
  sectionId: 'checks-section',
  position: 1,
  plannedDate: '2026-09-23',
});
create('Alpha', {
  listId: 'checks-list',
  sectionId: 'checks-section',
  position: 2,
  plannedDate: '2026-09-22',
});
assert.equal(sortTasks(state.tasks, 'title')[0].title, 'Alpha');
assert.equal(sortTasks(state.tasks, 'date')[0].title, 'Alpha');
assert.equal(sortTasks(state.tasks, 'manual')[0].title, 'Zulu');
run({
  type: 'organization.put',
  entity: 'sections',
  value: {
    ...state.sections[0],
    name: 'Renamed',
    listId: 'inbox',
    collapsed: true,
    position: 3,
  },
});
assert(state.tasks.every((t) => t.listId === 'inbox'));
run({ type: 'organization.delete', entity: 'sections', id: 'checks-section' });
assert(state.tasks.every((t) => t.sectionId === null));
run({
  type: 'task.patch',
  ids: ['Zulu', 'Alpha'],
  patch: { listId: 'checks-list', plannedDate: '2026-09-22' },
});
run({
  type: 'organization.put',
  entity: 'lists',
  value: { ...state.lists[1], archived: true, name: 'Renamed list' },
});
assert.equal(visibleTasks(state, 'today', '2026-09-22').length, 0);
run({
  type: 'organization.put',
  entity: 'lists',
  value: { ...state.lists[1], archived: false },
});
assert.equal(visibleTasks(state, 'today', '2026-09-22').length, 2);
const bulkWontDo = run({
  type: 'task.status',
  ids: ['Zulu', 'Alpha'],
  status: 'wont-do',
});
assert.equal(visibleTasks(state, 'checks-list', '2026-09-22').length, 2);
run({ type: 'undo', changes: bulkWontDo.inverse });
run({ type: 'organization.delete', entity: 'lists', id: 'checks-list' });
assert.equal(visibleTasks(state, 'checks-list', '2026-09-22').length, 0);
run({ type: 'task.restore', ids: ['Zulu', 'Alpha'] });
assert(state.tasks.every((t) => !t.deletedAt && t.listId === 'inbox'));
console.log(
  'Organization: rename, section moves, archive, sorting, bulk Won’t Do/Undo, list deletion and restore passed.',
);
