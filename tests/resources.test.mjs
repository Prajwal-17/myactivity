import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { resolve } from 'node:path';
import test from 'node:test';
import { build } from 'esbuild';

const root = process.cwd();
const migrationPath = resolve(root, 'drizzle/0000_yellow_malice.sql');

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

async function createDatabase(migrated = true) {
  const database = new DatabaseSync(':memory:');
  database.exec('PRAGMA foreign_keys = ON');
  database.exec(await readFile(migrationPath, 'utf8'));
  if (migrated)
    database.exec(
      await readFile(resolve(root, 'drizzle/0001_tense_exiles.sql'), 'utf8'),
    );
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
  const { database } = await createDatabase(false);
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

test('planning migration preserves existing tasks with safe defaults', async () => {
  const { database, d1 } = await createDatabase(false);
  try {
    addUser(database, 'alice', 'alice@example.com');
    database
      .prepare(
        "INSERT INTO tasks (id, user_id, title, created_at, updated_at) VALUES ('existing', 'alice', 'Existing task', '2026-09-25', '2026-09-25')",
      )
      .run();
    database.exec(
      await readFile(resolve(root, 'drizzle/0001_tense_exiles.sql'), 'utf8'),
    );
    const resources = await loadSourceModule('src/app/api/_lib/resources.ts');
    const task = await resources.findTask(d1, 'alice', 'existing');
    assert.equal(task.title, 'Existing task');
    assert.equal(task.aiAgent, false);
    assert.equal(task.cancelledAt, null);
    assert.equal(task.goalWeek, null);
  } finally {
    database.close();
  }
});

test('duplicate resets the whole task tree, preserves context, and isolates owners', async () => {
  const resources = await loadSourceModule('src/app/api/_lib/resources.ts');
  const { database, d1 } = await createDatabase();
  try {
    addUser(database, 'alice', 'alice@example.com');
    addUser(database, 'bob', 'bob@example.com');
    await resources.createProject(d1, 'alice', {
      id: 'destination',
      name: 'Destination',
      color: 'blue',
    });
    await resources.createProject(d1, 'bob', {
      id: 'private',
      name: 'Private',
      color: 'rose',
    });
    await resources.createTask(
      d1,
      'alice',
      taskData('parent', {
        notes: 'Context',
        aiAgent: true,
        goalWeek: '2026-09-21',
        date: '2026-09-25',
        time: '17:30',
        completedAt: '2026-09-25T10:00:00Z',
      }),
    );
    await resources.createTask(
      d1,
      'alice',
      taskData('child', {
        parentId: 'parent',
        notes: 'Child context',
        aiAgent: true,
        date: '2026-09-26',
        completedAt: '2026-09-25T10:00:00Z',
        position: 7,
      }),
    );
    await resources.createAttachment(d1, 'alice', 'parent', {
      id: 'attachment',
      objectKey: 'private-object',
      fileName: 'context.txt',
      contentType: 'text/plain',
      size: 20,
      createdAt: '2026-09-25T10:00:00Z',
    });
    await assert.rejects(
      resources.duplicateTask(d1, 'bob', 'parent', null),
      /Task not found/,
    );
    await assert.rejects(
      resources.duplicateTask(d1, 'alice', 'parent', 'private'),
      /Project not found/,
    );
    const copies = await resources.duplicateTask(
      d1,
      'alice',
      'parent',
      'destination',
    );
    assert.equal(copies.length, 2);
    assert.equal(copies[0].parentId, null);
    assert.equal(copies[1].parentId, copies[0].id);
    assert.equal(copies[0].notes, 'Context');
    assert.equal(copies[1].notes, 'Child context');
    assert.equal(copies[1].position, 7);
    for (const copy of copies) {
      assert.equal(copy.date, null);
      assert.equal(copy.time, null);
      assert.equal(copy.completedAt, null);
      assert.equal(copy.cancelledAt, null);
      assert.equal(copy.aiAgent, true);
      assert.equal(copy.projectId, 'destination');
      assert.deepEqual(
        await resources.listTaskAttachments(d1, 'alice', copy.id),
        [],
      );
    }
    assert.equal(
      (await resources.listTaskAttachments(d1, 'alice', 'parent')).length,
      1,
    );
    assert.equal(
      (await resources.findTask(d1, 'alice', 'parent')).completedAt,
      '2026-09-25T10:00:00Z',
    );
    // A failing child insert must not leave a partial duplicate behind.
    database.exec(
      "CREATE TRIGGER fail_duplicate_child BEFORE INSERT ON tasks WHEN NEW.parent_id IS NOT NULL AND NEW.id != 'child' BEGIN SELECT RAISE(ABORT, 'forced child failure'); END",
    );
    const before = (await resources.listTasks(d1, 'alice', null)).length;
    await assert.rejects(
      resources.duplicateTask(d1, 'alice', 'parent', null),
      /forced child failure/,
    );
    assert.equal((await resources.listTasks(d1, 'alice', null)).length, before);
  } finally {
    database.close();
  }
});

test('AI assignment, cancellation, and restoration preserve subtasks and files', async () => {
  const resources = await loadSourceModule('src/app/api/_lib/resources.ts');
  const { database, d1 } = await createDatabase();
  try {
    addUser(database, 'alice', 'alice@example.com');
    addUser(database, 'bob', 'bob@example.com');
    const source = await resources.createTask(
      d1,
      'alice',
      taskData('parent', { aiAgent: true }),
    );
    await resources.createTask(
      d1,
      'alice',
      taskData('child', { parentId: 'parent' }),
    );
    await resources.createAttachment(d1, 'alice', 'parent', {
      id: 'file',
      objectKey: 'object',
      fileName: 'notes.txt',
      contentType: 'text/plain',
      size: 10,
      createdAt: '2026-09-25T10:00:00Z',
    });
    const canceled = await resources.updateTask(d1, 'alice', 'parent', {
      ...source,
      cancelledAt: '2026-09-25T10:00:00Z',
      cancellationReason: 'Changed plans',
    });
    assert.equal(canceled.aiAgent, true);
    assert.equal(canceled.cancellationReason, 'Changed plans');
    assert.equal(canceled.completedAt, null);
    assert.equal((await resources.listTasks(d1, 'alice', null)).length, 2);
    assert.equal(
      (await resources.listTaskAttachments(d1, 'alice', 'parent')).length,
      1,
    );
    assert.equal(
      await resources.updateTask(d1, 'bob', 'parent', canceled),
      null,
    );
    const restored = await resources.updateTask(d1, 'alice', 'parent', {
      ...canceled,
      cancelledAt: null,
      cancellationReason: '',
    });
    assert.equal(restored.cancelledAt, null);
    assert.equal(restored.aiAgent, true);
  } finally {
    database.close();
  }
});

test('weekly goals retain history and remain private to each owner', async () => {
  const resources = await loadSourceModule('src/app/api/_lib/resources.ts');
  const { database, d1 } = await createDatabase();
  try {
    addUser(database, 'alice', 'alice@example.com');
    addUser(database, 'bob', 'bob@example.com');
    await resources.saveWeeklyGoal(
      d1,
      'alice',
      '2026-09-21',
      'Ship authentication',
    );
    await resources.saveWeeklyGoal(d1, 'alice', '2026-09-28', 'Ship uploads');
    await resources.saveWeeklyGoal(d1, 'bob', '2026-09-21', 'Private goal');
    await resources.saveWeeklyGoal(
      d1,
      'alice',
      '2026-09-21',
      'Ship secure authentication',
    );
    const goals = await resources.listWeeklyGoals(d1, 'alice');
    assert.deepEqual(
      goals.map((goal) => goal.title),
      ['Ship uploads', 'Ship secure authentication'],
    );
    assert.deepEqual(
      (await resources.listWeeklyGoals(d1, 'bob')).map((goal) => goal.title),
      ['Private goal'],
    );
    await resources.saveWeeklyGoal(d1, 'alice', '2026-09-21', '');
    assert.equal(
      (await resources.listWeeklyGoals(d1, 'alice'))[0].title,
      'Ship uploads',
    );
  } finally {
    database.close();
  }
});

test('planning validation and clipboard exports include subtasks and AI intent', async () => {
  const { taskWriteSchema, weeklyGoalWriteSchema } =
    await loadSourceModule('src/types.ts');
  assert.equal(taskWriteSchema.safeParse(taskData('valid')).success, true);
  assert.equal(
    taskWriteSchema.safeParse(
      taskData('both', {
        completedAt: '2026-09-25T10:00:00Z',
        cancelledAt: '2026-09-25T10:00:00Z',
      }),
    ).success,
    false,
  );
  assert.equal(
    taskWriteSchema.safeParse(
      taskData('wrong-week', { goalWeek: '2026-09-22' }),
    ).success,
    false,
  );
  assert.equal(
    weeklyGoalWriteSchema.safeParse({ weekStart: '2026-09-21', title: 'Ship' })
      .success,
    true,
  );
  assert.equal(
    weeklyGoalWriteSchema.safeParse({ weekStart: '2026-09-22', title: 'Ship' })
      .success,
    false,
  );
  const { taskListText } = await loadSourceModule('src/lib/task-export.ts');
  const text = taskListText([
    {
      title: 'Ship',
      notes: 'Use the feature branch',
      aiAgent: true,
      subtasks: [{ title: 'Test', done: true }],
    },
  ]);
  assert.equal(
    text,
    '- [ ] Ship [AI agent]\n  Use the feature branch\n  - [x] Test',
  );
});
