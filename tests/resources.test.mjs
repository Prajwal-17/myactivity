import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { resolve } from 'node:path';
import test from 'node:test';
import { build } from 'esbuild';

const root = process.cwd();
const migrationPaths = [
  resolve(root, 'drizzle/0000_yellow_malice.sql'),
  resolve(root, 'drizzle/0001_cool_pretty_boy.sql'),
];

async function loadSourceModule(sourcePath) {
  const result = await build({
    entryPoints: [resolve(root, sourcePath)],
    bundle: true,
    platform: 'node',
    target: 'node24',
    format: 'esm',
    write: false,
    alias: { '@': root },
  });
  const source = Buffer.from(result.outputFiles[0].text).toString('base64');
  return import(`data:text/javascript;base64,${source}`);
}

class TestStatement {
  constructor(database, sql) {
    this.database = database;
    this.sql = sql;
    this.values = [];
  }

  bind(...values) {
    this.values = values;
    return this;
  }

  async first() {
    return this.database.prepare(this.sql).get(...this.values) ?? null;
  }

  async all() {
    return { results: this.database.prepare(this.sql).all(...this.values) };
  }

  async run() {
    const result = this.database.prepare(this.sql).run(...this.values);
    return { meta: { changes: Number(result.changes) } };
  }
}

class TestD1 {
  constructor(database) {
    this.database = database;
  }

  prepare(sql) {
    return new TestStatement(this.database, sql);
  }

  async batch(statements) {
    const results = [];
    this.database.exec('BEGIN');
    try {
      for (const statement of statements) {
        const result = this.database
          .prepare(statement.sql)
          .run(...statement.values);
        results.push({ meta: { changes: Number(result.changes) } });
      }
      this.database.exec('COMMIT');
      return results;
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
  }
}

async function createDatabase() {
  const database = new DatabaseSync(':memory:');
  database.exec('PRAGMA foreign_keys = ON');
  for (const migrationPath of migrationPaths)
    database.exec(await readFile(migrationPath, 'utf8'));
  return { database, d1: new TestD1(database) };
}

function addUser(database, id, email) {
  const now = Date.now();
  database
    .prepare(
      'INSERT INTO user (id, name, email, email_verified, image, created_at, updated_at) VALUES (?, ?, ?, 1, NULL, ?, ?)',
    )
    .run(id, id, email, now, now);
}

function taskData(id, overrides = {}) {
  return {
    id,
    title: id,
    notes: '',
    projectId: null,
    parentId: null,
    date: null,
    time: null,
    completedAt: null,
    position: 0,
    ...overrides,
  };
}

test('fresh baseline contains only Better Auth and resource tables', async () => {
  const { database } = await createDatabase();
  try {
    const tables = database
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map(({ name }) => name)
      .sort();
    assert.deepEqual(tables, [
      'account',
      'attachments',
      'projects',
      'rate_limit',
      'session',
      'tasks',
      'user',
      'verification',
      'weekly_notes',
    ]);

    const taskColumns = database
      .prepare('PRAGMA table_info(tasks)')
      .all()
      .map(({ name }) => name)
      .sort();
    assert.deepEqual(taskColumns, [
      'completed_at',
      'created_at',
      'due_date',
      'due_time',
      'id',
      'notes',
      'parent_id',
      'position',
      'project_id',
      'title',
      'updated_at',
      'user_id',
    ]);
    const attachmentColumns = database
      .prepare('PRAGMA table_info(attachments)')
      .all()
      .map(({ name }) => name);
    assert.equal(attachmentColumns.includes('object_key'), true);
    assert.equal(attachmentColumns.includes('content'), false);
    assert.equal(attachmentColumns.includes('body'), false);
    assert.equal(attachmentColumns.includes('timezone'), false);
  } finally {
    database.close();
  }
});

test('weekly plans and reviews persist independently and stay owner-scoped', async () => {
  const resources = await loadSourceModule('src/app/api/_lib/resources.ts');
  const { database, d1 } = await createDatabase();
  try {
    addUser(database, 'alice', 'alice@example.com');
    addUser(database, 'bob', 'bob@example.com');
    const week = '2026-10-05';
    assert.deepEqual(await resources.findWeeklyNote(d1, 'alice', week), {
      weekStart: week,
      plan: '',
      review: '',
      updatedAt: null,
    });
    await resources.updateWeeklyNote(d1, 'alice', week, {
      plan: '# Ship the release',
    });
    await resources.updateWeeklyNote(d1, 'alice', week, {
      review: '- Kept the scope tight',
    });
    const saved = await resources.findWeeklyNote(d1, 'alice', week);
    assert.equal(saved.plan, '# Ship the release');
    assert.equal(saved.review, '- Kept the scope tight');
    assert.equal(
      await resources.findWeeklyNote(d1, 'bob', week).then((note) => note.plan),
      '',
    );
  } finally {
    database.close();
  }
});

test('allowlist accepts only verified configured Google accounts', async () => {
  const { ownerEmails, isAllowedUser } = await loadSourceModule('lib/owner.ts');
  const configured =
    ' FIRST@example.com, second@example.com\nthird@example.com ';
  assert.deepEqual(
    [...ownerEmails(configured)],
    ['first@example.com', 'second@example.com', 'third@example.com'],
  );
  assert.equal(
    isAllowedUser(
      { email: 'First@Example.com', emailVerified: true },
      configured,
    ),
    true,
  );
  assert.equal(
    isAllowedUser(
      { email: 'other@example.com', emailVerified: true },
      configured,
    ),
    false,
  );
  assert.equal(
    isAllowedUser(
      { email: 'first@example.com', emailVerified: false },
      configured,
    ),
    false,
  );
  assert.equal(isAllowedUser({ email: 'first@example.com' }, undefined), false);
});

test('a sparse task update preserves another client’s intervening edit', async () => {
  const resources = await loadSourceModule('src/app/api/_lib/resources.ts');
  const { database, d1 } = await createDatabase();
  try {
    addUser(database, 'alice', 'alice@example.com');
    addUser(database, 'bob', 'bob@example.com');
    const current = await resources.createTask(d1, 'alice', taskData('task'));
    database
      .prepare('UPDATE tasks SET notes = ? WHERE id = ?')
      .run('Newer note from another client', 'task');
    const saved = await resources.updateTask(
      d1,
      'alice',
      'task',
      { ...current, title: 'Updated title' },
      { current, fields: ['title'] },
    );
    assert.equal(saved.title, 'Updated title');
    assert.equal(saved.notes, 'Newer note from another client');
    assert.equal(await resources.findTask(d1, 'bob', 'task'), null);
  } finally {
    database.close();
  }
});

test('project, task, and attachment CRUD stays isolated by owner', async () => {
  const resources = await loadSourceModule('src/app/api/_lib/resources.ts');
  const { database, d1 } = await createDatabase();
  try {
    addUser(database, 'alice', 'alice@example.com');
    addUser(database, 'bob', 'bob@example.com');

    const aliceProject = await resources.createProject(d1, 'alice', {
      id: 'alice-project',
      name: 'Alice project',
      color: 'blue',
    });
    await resources.createProject(d1, 'bob', {
      id: 'bob-project',
      name: 'Bob project',
      color: 'rose',
    });
    assert.equal(aliceProject.position, 0);
    assert.deepEqual(
      (await resources.listProjects(d1, 'alice')).map((item) => item.id),
      ['alice-project'],
    );
    assert.equal(await resources.findProject(d1, 'bob', 'alice-project'), null);
    assert.equal(
      await resources.deleteProject(d1, 'bob', 'alice-project'),
      false,
    );

    const aliceTask = await resources.createTask(
      d1,
      'alice',
      taskData('alice-task', { projectId: 'alice-project' }),
    );
    await resources.createTask(
      d1,
      'bob',
      taskData('bob-task', { projectId: 'bob-project' }),
    );
    assert.equal(aliceTask.title, 'alice-task');
    assert.equal(await resources.findTask(d1, 'bob', 'alice-task'), null);
    assert.deepEqual(
      (await resources.listTasks(d1, 'alice', null)).map((item) => item.id),
      ['alice-task'],
    );
    assert.deepEqual(
      (await resources.listTasks(d1, 'alice', 'alice-project')).map(
        (item) => item.id,
      ),
      ['alice-task'],
    );

    const { id: _taskId, ...aliceTaskPatch } = taskData('alice-task', {
      projectId: 'alice-project',
    });
    const updatedTask = await resources.updateTask(d1, 'alice', 'alice-task', {
      ...aliceTaskPatch,
      title: 'Updated task',
    });
    assert.equal(updatedTask.title, 'Updated task');
    assert.equal(
      await resources.updateTask(d1, 'bob', 'alice-task', {
        ...aliceTaskPatch,
      }),
      null,
    );

    const attachment = {
      id: 'alice-attachment',
      objectKey: 'attachments/alice-attachment',
      fileName: 'report.csv',
      contentType: 'text/csv',
      size: 24,
      createdAt: new Date().toISOString(),
    };
    await resources.createAttachment(d1, 'alice', 'alice-task', attachment);
    assert.deepEqual(
      (await resources.listTaskAttachments(d1, 'alice', 'alice-task')).map(
        (row) => ({ ...row }),
      ),
      [
        {
          id: 'alice-attachment',
          fileName: 'report.csv',
          contentType: 'text/csv',
          size: 24,
          createdAt: attachment.createdAt,
        },
      ],
    );
    assert.deepEqual(
      await resources.listTaskAttachments(d1, 'bob', 'alice-task'),
      [],
    );
    assert.equal(
      await resources.findAttachment(d1, 'bob', attachment.id),
      null,
    );
    assert.equal(
      await resources.deleteAttachment(d1, 'bob', attachment.id),
      false,
    );
    assert.equal(
      await resources
        .findAttachment(d1, 'alice', attachment.id)
        .then((item) => item?.objectKey),
      attachment.objectKey,
    );
    assert.equal(
      await resources.deleteAttachment(d1, 'alice', attachment.id),
      true,
    );

    assert.equal(
      await resources
        .updateProject(d1, 'alice', 'alice-project', {
          name: 'Updated project',
          color: 'green',
          archived: true,
        })
        .then((project) => project?.name),
      'Updated project',
    );
    assert.equal(
      await resources.deleteProject(d1, 'alice', 'alice-project'),
      true,
    );
    assert.equal(
      (await resources.findTask(d1, 'alice', 'alice-task')).projectId,
      null,
    );
    assert.equal(await resources.deleteTask(d1, 'alice', 'alice-task'), true);
    assert.equal(await resources.findTask(d1, 'alice', 'alice-task'), null);
  } finally {
    database.close();
  }
});

test('subtasks move between parents and cannot cross owners or projects', async () => {
  const resources = await loadSourceModule('src/app/api/_lib/resources.ts');
  const { moveTaskHierarchy } = await loadSourceModule(
    'src/lib/task-hierarchy.ts',
  );
  const { database, d1 } = await createDatabase();
  try {
    addUser(database, 'alice', 'alice@example.com');
    addUser(database, 'bob', 'bob@example.com');
    await resources.createProject(d1, 'alice', {
      id: 'project-one',
      name: 'One',
      color: 'blue',
    });
    await resources.createProject(d1, 'alice', {
      id: 'project-two',
      name: 'Two',
      color: 'rose',
    });
    await resources.createProject(d1, 'bob', {
      id: 'bob-project',
      name: 'Bob',
      color: 'green',
    });
    await resources.createTask(
      d1,
      'alice',
      taskData('root-a', { projectId: 'project-one', position: 0 }),
    );
    await resources.createTask(
      d1,
      'alice',
      taskData('root-b', { projectId: 'project-one', position: 1 }),
    );
    await resources.createTask(
      d1,
      'alice',
      taskData('child', {
        projectId: 'project-one',
        parentId: 'root-a',
      }),
    );
    await resources.createTask(
      d1,
      'bob',
      taskData('bob-root', { projectId: 'bob-project' }),
    );

    const roots = await resources.listTasks(d1, 'alice', 'project-one');
    const child = roots.find((task) => task.id === 'child');
    const tree = [
      {
        ...roots.find((task) => task.id === 'root-a'),
        done: false,
        createdAt: 1,
        completedAt: null,
        subtasks: [
          {
            id: child.id,
            title: child.title,
            done: false,
            parentId: child.parentId,
            projectId: child.projectId,
            notes: child.notes,
            date: child.date,
            time: child.time,
            completedAt: null,
            createdAt: 2,
            position: 0,
          },
        ],
      },
      {
        ...roots.find((task) => task.id === 'root-b'),
        done: false,
        createdAt: 3,
        completedAt: null,
        subtasks: [],
      },
    ];
    const moved = moveTaskHierarchy(
      tree,
      { kind: 'subtask', taskId: 'root-a', subtaskId: 'child' },
      { kind: 'task', taskId: 'root-b', placement: 'inside' },
    );
    assert.ok(moved);
    assert.equal(moved[0].subtasks.length, 0);
    assert.equal(moved[1].subtasks[0].id, 'child');

    const updated = await resources.updateTask(d1, 'alice', 'child', {
      title: child.title,
      notes: child.notes,
      projectId: child.projectId,
      parentId: 'root-b',
      date: child.date,
      time: child.time,
      completedAt: child.completedAt,
      position: 0,
    });
    assert.equal(updated.parentId, 'root-b');
    assert.equal(
      (await resources.listTasks(d1, 'alice', 'project-one')).find(
        (task) => task.id === 'child',
      ).parentId,
      'root-b',
    );
    await assert.rejects(
      resources.updateTask(d1, 'alice', 'child', {
        title: child.title,
        notes: child.notes,
        projectId: 'project-two',
        parentId: 'root-b',
        date: child.date,
        time: child.time,
        completedAt: child.completedAt,
        position: 0,
      }),
      (error) => error.status === 400,
    );
    await assert.rejects(
      resources.updateTask(d1, 'alice', 'child', {
        title: child.title,
        notes: child.notes,
        projectId: 'project-one',
        parentId: 'bob-root',
        date: child.date,
        time: child.time,
        completedAt: child.completedAt,
        position: 0,
      }),
      (error) => error.status === 400,
    );
    assert.equal(await resources.deleteTask(d1, 'alice', 'root-b'), true);
    assert.equal(await resources.findTask(d1, 'alice', 'child'), null);

    await resources.createTask(
      d1,
      'alice',
      taskData('root-c', { projectId: 'project-one' }),
    );
    await resources.createTask(
      d1,
      'alice',
      taskData('grandchild-c', {
        projectId: 'project-one',
        parentId: 'root-c',
      }),
    );
    await resources.updateTask(d1, 'alice', 'root-c', {
      title: 'root-c',
      notes: '',
      projectId: 'project-one',
      parentId: 'root-a',
      date: null,
      time: null,
      completedAt: null,
      position: 0,
    });
    assert.equal(
      (await resources.findTask(d1, 'alice', 'grandchild-c')).parentId,
      'root-a',
    );
  } finally {
    database.close();
  }
});

test('dates follow India time and task labels use 12-hour time', async () => {
  const { APP_TIME_ZONE, dayKey, formatTime, scheduledInstant, taskDateLabel } =
    await loadSourceModule('src/lib/dates.ts');
  assert.equal(APP_TIME_ZONE, 'Asia/Kolkata');
  assert.equal(dayKey(new Date('2026-02-01T18:29:59.000Z')), '2026-02-01');
  assert.equal(dayKey(new Date('2026-02-01T18:30:00.000Z')), '2026-02-02');
  assert.equal(
    scheduledInstant('2026-02-02', '00:00').toISOString(),
    '2026-02-01T18:30:00.000Z',
  );
  assert.equal(
    scheduledInstant('2026-02-02', '23:59').toISOString(),
    '2026-02-02T18:29:00.000Z',
  );
  assert.equal(formatTime('00:00'), '12:00 AM');
  assert.equal(formatTime('09:05'), '9:05 AM');
  assert.equal(formatTime('12:00'), '12:00 PM');
  assert.equal(formatTime('23:59'), '11:59 PM');
  assert.equal(taskDateLabel('2026-09-17', '2026-09-25'), '17 Thu');
  assert.equal(taskDateLabel('2026-10-02', '2026-09-25'), '2 Oct Fri');
});

test('namespaced demo IDs remain valid for later task and project updates', async () => {
  const { projectWriteSchema, taskWriteSchema } =
    await loadSourceModule('src/types.ts');
  assert.equal(
    projectWriteSchema.safeParse({
      id: 'user-1:demo:launch',
      name: 'Demo launch',
      color: 'green',
    }).success,
    true,
  );
  assert.equal(
    taskWriteSchema.safeParse({
      id: 'user-1:demo:week',
      title: 'Publish the weekly progress update',
      notes: '',
      projectId: 'user-1:demo:launch',
      parentId: null,
      date: '2026-10-06',
      time: '11:00',
      completedAt: '2026-10-06T08:54:00.000Z',
      position: 0,
    }).success,
    true,
  );
});

test('attachment types, filenames, and stream size cap are enforced', async () => {
  const uploads = await loadSourceModule('src/app/api/_lib/uploads.ts');
  const { isPreviewableImageType, MAX_ATTACHMENT_SIZE } =
    await loadSourceModule('src/lib/constants.ts');
  assert.equal(
    uploads.normalizeContentType('text/csv; charset=utf-8'),
    'text/csv',
  );
  assert.equal(uploads.normalizeContentType('application/octet-stream'), null);
  assert.equal(isPreviewableImageType('image/jpeg'), true);
  assert.equal(isPreviewableImageType('image/svg+xml'), false);
  assert.equal(uploads.safeFileName('../results.csv'), 'results.csv');
  assert.equal(uploads.safeFileName('bad\u0000name.pdf'), 'badname.pdf');
  assert.equal(
    uploads.assertUploadLength(String(MAX_ATTACHMENT_SIZE)),
    MAX_ATTACHMENT_SIZE,
  );
  assert.equal(uploads.assertUploadLength(null), null);
  assert.throws(
    () => uploads.assertUploadLength(String(MAX_ATTACHMENT_SIZE + 1)),
    (error) => error.status === 413,
  );
  assert.throws(
    () => uploads.assertUploadLength('unknown'),
    (error) => error.status === 400,
  );
  assert.throws(
    () => uploads.assertUploadLength('0'),
    (error) => error.status === 400,
  );
  assert.match(
    uploads.attachmentDisposition('Screenshot_20260923_010105.jpg', true),
    /^inline;/,
  );
  assert.match(
    uploads.attachmentDisposition('Screenshot_20260923_010105.jpg'),
    /^attachment;/,
  );

  function bodyOfSize(totalSize) {
    let sent = 0;
    const chunk = new Uint8Array(1024 * 1024);
    return new ReadableStream({
      pull(controller) {
        if (sent >= totalSize) {
          controller.close();
          return;
        }
        const length = Math.min(chunk.byteLength, totalSize - sent);
        controller.enqueue(chunk.subarray(0, length));
        sent += length;
        if (sent === totalSize) controller.close();
      },
    });
  }

  async function countBytes(stream) {
    const reader = stream.getReader();
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) return size;
      size += value.byteLength;
    }
  }

  const originalFixedLengthStream = globalThis.FixedLengthStream;
  globalThis.FixedLengthStream = class extends TransformStream {
    constructor(length) {
      let size = 0;
      super({
        transform(chunk, controller) {
          size += chunk.byteLength;
          if (size > length) throw new RangeError('Too many bytes');
          controller.enqueue(chunk);
        },
        flush() {
          if (size !== length) throw new RangeError('Unexpected stream length');
        },
      });
    }
  };
  try {
    const fixedLength = uploads.fixedLengthUploadStream(bodyOfSize(16), 16);
    assert.equal(await countBytes(fixedLength), 16);
    await assert.rejects(
      countBytes(uploads.fixedLengthUploadStream(bodyOfSize(17), 16)),
      RangeError,
    );
    await assert.rejects(
      countBytes(uploads.fixedLengthUploadStream(bodyOfSize(15), 16)),
      RangeError,
    );
  } finally {
    if (originalFixedLengthStream === undefined)
      delete globalThis.FixedLengthStream;
    else globalThis.FixedLengthStream = originalFixedLengthStream;
  }

  const exactlyMaximum = uploads.limitUploadStream(
    bodyOfSize(MAX_ATTACHMENT_SIZE),
  );
  assert.equal(await countBytes(exactlyMaximum.stream), MAX_ATTACHMENT_SIZE);
  assert.equal(exactlyMaximum.size(), MAX_ATTACHMENT_SIZE);

  const tooLarge = uploads.limitUploadStream(
    bodyOfSize(MAX_ATTACHMENT_SIZE + 1),
  );
  await assert.rejects(
    countBytes(tooLarge.stream),
    (error) => error.status === 413,
  );
});
