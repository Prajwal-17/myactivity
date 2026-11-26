import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getDb } from '../db/index';
import * as resources from '../src/server/_lib/resources';
import * as writingResources from '../src/server/_lib/writing';
import { isAllowedUser, ownerEmails } from '../lib/owner';
import { moveTaskHierarchy } from '@myactivity/shared/domain/task-hierarchy';
import {
  APP_TIME_ZONE,
  dayKey,
  formatTime,
  scheduledInstant,
  taskDateLabel,
} from '@myactivity/shared/domain/dates';
import {
  projectWriteSchema,
  taskResourceSchema,
  taskWriteSchema,
  writingEntrySchema,
} from '@myactivity/shared/domain';
import * as uploads from '../src/server/_lib/uploads';
import {
  MAX_ATTACHMENT_SIZE,
  isPreviewableImageType,
} from '@myactivity/shared/domain/constants';

const root = process.cwd();
const migrationPaths = [
  resolve(root, 'drizzle/0000_yellow_malice.sql'),
  resolve(root, 'drizzle/0001_cool_pretty_boy.sql'),
  resolve(root, 'drizzle/0002_minor_mastermind.sql'),
  resolve(root, 'drizzle/0003_fearless_silvermane.sql'),
  resolve(root, 'drizzle/0004_huge_goblin_queen.sql'),
  resolve(root, 'drizzle/0005_kind_toxin.sql'),
];

class TestStatement {
  database: DatabaseSync;
  sql: string;
  values: unknown[] = [];
  constructor(database: DatabaseSync, sql: string) {
    this.database = database;
    this.sql = sql;
  }

  bind(...values: unknown[]) {
    this.values = values;
    return this;
  }

  async first() {
    return (
      this.database.prepare(this.sql).get(...(this.values as any[])) ?? null
    );
  }

  async all() {
    return {
      results: this.database.prepare(this.sql).all(...(this.values as any[])),
    };
  }

  async raw() {
    return this.database
      .prepare(this.sql)
      .all(...(this.values as any[]))
      .map((row: any) => Object.values(row));
  }

  async run() {
    // D1 reports total changes, including foreign-key cascades (unlike SQLite's
    // statement.changes). Match the local Worker so deletes cannot falsely 404.
    const before = Number(
      this.database.prepare('SELECT total_changes() AS n').get()!.n,
    );
    this.database.prepare(this.sql).run(...(this.values as any[]));
    const after = Number(
      this.database.prepare('SELECT total_changes() AS n').get()!.n,
    );
    return { meta: { changes: after - before } };
  }

  get sqlText() {
    return this.sql;
  }
}

class TestD1 {
  database: DatabaseSync;
  constructor(database: DatabaseSync) {
    this.database = database;
  }

  prepare(sql: string) {
    return new TestStatement(this.database, sql);
  }

  async batch(statements: { sql: string; values: unknown[] }[]) {
    const results = [];
    this.database.exec('BEGIN');
    try {
      for (const statement of statements) {
        const result = this.database
          .prepare((statement as any).sql ?? (statement as any).sqlText ?? '')
          .run(...(((statement as any).values ?? []) as any[]));
        // Fallback: TestStatement instances carry sql/values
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

async function createDatabase(migrations = migrationPaths.length) {
  const database = new DatabaseSync(':memory:');
  database.exec('PRAGMA foreign_keys = ON');
  for (const migrationPath of migrationPaths.slice(0, migrations))
    database.exec(await readFile(migrationPath, 'utf8'));
  // @ts-expect-error test D1 shim
  const db = getDb(new TestD1(database));
  return { database, db };
}

function addUser(database: DatabaseSync, id: string, email: string) {
  const now = Date.now();
  database
    .prepare(
      'INSERT INTO user (id, name, email, email_verified, image, created_at, updated_at) VALUES (?, ?, ?, 1, NULL, ?, ?)',
    )
    .run(id, id, email, now, now);
}

function taskData(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    title: id,
    notes: '',
    projectId: null,
    parentId: null,
    date: null,
    time: null,
    end_time: null,
    completedAt: null,
    position: 0,
    ...overrides,
  };
}

describe('resources', () => {
  // Regression (user report): a workspace load failed with Zod invalid_format
  // datetime on ['createdAt']/['updatedAt'] because persisted rows held older
  // ISO forms while the read schemas demanded the canonical `…Z` only. The
  // API now serializes stored instants canonically for every client, and the
  // shared read schemas normalize anything that still arrives older.
  it('historical timestamp forms serialize canonically from the API and parse client-side', async () => {
    const { database, db } = await createDatabase();
    try {
      addUser(database, 'alice', 'alice@example.com');
      await resources.createTask(db, 'alice', taskData('task'));
      database
        .prepare(
          "UPDATE tasks SET created_at = '2026-11-26 04:00:00', updated_at = '2026-11-26T04:00:00+00:00', completed_at = '2026-11-26 05:00:00' WHERE id = 'task'",
        )
        .run();
      database
        .prepare(
          "INSERT INTO projects (id, user_id, name, color, archived, position, created_at, updated_at) VALUES ('project', 'alice', 'Work', 'blue', 0, 0, '2026-11-25T10:00:00+05:30', '2026-11-25 10:00:00')",
        )
        .run();
      database
        .prepare(
          "INSERT INTO writing (id, user_id, content, entry_date, entry_time, created_at, updated_at) VALUES ('entry', 'alice', 'Idea', '2026-11-26', '09:00', '2026-11-26T14:30:00+05:30', '2026-11-26 09:00:00')",
        )
        .run();

      const [task] = await resources.listTasks(db, 'alice', null);
      expect(task.createdAt).toBe('2026-11-26T04:00:00.000Z');
      expect(task.updatedAt).toBe('2026-11-26T04:00:00.000Z');
      expect(task.completedAt).toBe('2026-11-26T05:00:00.000Z');
      const [project] = await resources.listProjects(db, 'alice');
      expect(project.createdAt).toBe('2026-11-25T04:30:00.000Z');
      expect(project.updatedAt).toBe('2026-11-25T10:00:00.000Z');
      const [entry] = await writingResources.listWriting(db, 'alice');
      expect(entry.createdAt).toBe('2026-11-26T09:00:00.000Z');
      expect(entry.updatedAt).toBe('2026-11-26T09:00:00.000Z');

      // The client workspace boundary parses the API bytes.
      expect(taskResourceSchema.parse(task).createdAt).toBe(
        '2026-11-26T04:00:00.000Z',
      );
      const parsedEntry = writingEntrySchema.parse(entry);
      expect(parsedEntry.createdAt).toBe('2026-11-26T09:00:00.000Z');
      expect(parsedEntry.date).toBe('2026-11-26');

      // An offset carries its instant: 10:00 at +05:30 is 04:30 UTC, and a
      // PATCH merge of the stored row still validates.
      expect(
        taskWriteSchema.safeParse({
          ...taskData('task'),
          completedAt: task.completedAt,
        }).success,
      ).toBe(true);
      // Canonical values pass through byte-identical.
      const canonical = await resources.createTask(
        db,
        'alice',
        taskData('fresh'),
      );
      expect(canonical.createdAt).toMatch(/^20\d\d-.*Z$/);
      const [fresh] = await resources.listTasks(db, 'alice', null);
      expect(fresh.id).toBe('task');
      expect(fresh.createdAt).toBe('2026-11-26T04:00:00.000Z');
    } finally {
      database.close();
    }
  });

  it('fresh baseline contains only Better Auth and resource tables', async () => {
    const { database } = await createDatabase();
    try {
      const tables = (
        database
          .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
          .all() as any[]
      )
        .map(({ name }) => name)
        .sort();
      expect(tables).toEqual([
        'account',
        'attachments',
        'projects',
        'rate_limit',
        'session',
        'tasks',
        'user',
        'verification',
        'weekly_notes',
        'writing',
      ]);

      const taskColumns = (
        database.prepare('PRAGMA table_info(tasks)').all() as any[]
      )
        .map(({ name }) => name)
        .sort();
      expect(taskColumns).toEqual([
        'completed_at',
        'created_at',
        'due_date',
        'due_time',
        'end_time',
        'id',
        'notes',
        'parent_id',
        'position',
        'project_id',
        'title',
        'updated_at',
        'user_id',
      ]);
      const attachmentColumns = (
        database.prepare('PRAGMA table_info(attachments)').all() as any[]
      ).map(({ name }) => name);
      expect(attachmentColumns.includes('object_key')).toBe(true);
      expect(attachmentColumns.includes('content')).toBe(false);
      expect(attachmentColumns.includes('body')).toBe(false);
      expect(attachmentColumns.includes('timezone')).toBe(false);
    } finally {
      database.close();
    }
  });

  it('weekly plans and reviews persist independently and stay owner-scoped', async () => {
    const { database, db } = await createDatabase();
    try {
      addUser(database, 'alice', 'alice@example.com');
      addUser(database, 'bob', 'bob@example.com');
      const week = '2026-10-05';
      expect(await resources.findWeeklyNote(db, 'alice', week)).toEqual({
        weekStart: week,
        plan: '',
        review: '',
        updatedAt: null,
      });
      await resources.updateWeeklyNote(db, 'alice', week, {
        plan: '# Ship the release',
      });
      await resources.updateWeeklyNote(db, 'alice', week, {
        review: '- Kept the scope tight',
      });
      const saved = await resources.findWeeklyNote(db, 'alice', week);
      expect(saved.plan).toBe('# Ship the release');
      expect(saved.review).toBe('- Kept the scope tight');
      expect(
        await resources
          .findWeeklyNote(db, 'bob', week)
          .then((note) => note.plan),
      ).toBe('');
    } finally {
      database.close();
    }
  });

  it('allowlist accepts only verified configured Google accounts', () => {
    const configured =
      ' FIRST@example.com, second@example.com\nthird@example.com ';
    expect([...ownerEmails(configured)]).toEqual([
      'first@example.com',
      'second@example.com',
      'third@example.com',
    ]);
    expect(
      isAllowedUser(
        { email: 'First@Example.com', emailVerified: true },
        configured,
      ),
    ).toBe(true);
    expect(
      isAllowedUser(
        { email: 'other@example.com', emailVerified: true },
        configured,
      ),
    ).toBe(false);
    expect(
      isAllowedUser(
        { email: 'first@example.com', emailVerified: false },
        configured,
      ),
    ).toBe(false);
    expect(
      isAllowedUser({ email: 'first@example.com' } as any, undefined),
    ).toBe(false);
  });

  it('a sparse task update preserves another client’s intervening edit', async () => {
    const { database, db } = await createDatabase();
    try {
      addUser(database, 'alice', 'alice@example.com');
      addUser(database, 'bob', 'bob@example.com');
      const current = await resources.createTask(db, 'alice', taskData('task'));
      database
        .prepare('UPDATE tasks SET notes = ? WHERE id = ?')
        .run('Newer note from another client', 'task');
      const saved = await resources.updateTask(
        db,
        'alice',
        'task',
        { ...current, title: 'Updated title' },
        { current, fields: ['title'] },
      );
      expect(saved!.title).toBe('Updated title');
      expect(saved!.notes).toBe('Newer note from another client');
      expect(await resources.findTask(db, 'bob', 'task')).toBe(null);
    } finally {
      database.close();
    }
  });

  it('project, task, and attachment CRUD stays isolated by owner', async () => {
    const { database, db } = await createDatabase();
    try {
      addUser(database, 'alice', 'alice@example.com');
      addUser(database, 'bob', 'bob@example.com');

      const aliceProject = await resources.createProject(db, 'alice', {
        id: 'alice-project',
        name: 'Alice project',
        color: 'blue',
      });
      await resources.createProject(db, 'bob', {
        id: 'bob-project',
        name: 'Bob project',
        color: 'rose',
      });
      expect(aliceProject.position).toBe(0);
      expect(
        (await resources.listProjects(db, 'alice')).map((item) => item.id),
      ).toEqual(['alice-project']);
      expect(await resources.findProject(db, 'bob', 'alice-project')).toBe(
        null,
      );
      expect(await resources.deleteProject(db, 'bob', 'alice-project')).toBe(
        false,
      );

      const aliceTask = await resources.createTask(
        db,
        'alice',
        taskData('alice-task', { projectId: 'alice-project' }),
      );
      await resources.createTask(
        db,
        'bob',
        taskData('bob-task', { projectId: 'bob-project' }),
      );
      expect(aliceTask.title).toBe('alice-task');
      expect(await resources.findTask(db, 'bob', 'alice-task')).toBe(null);
      expect(
        (await resources.listTasks(db, 'alice', null)).map((item) => item.id),
      ).toEqual(['alice-task']);
      expect(
        (await resources.listTasks(db, 'alice', 'alice-project')).map(
          (item) => item.id,
        ),
      ).toEqual(['alice-task']);

      const { id: _taskId, ...aliceTaskPatch } = taskData('alice-task', {
        projectId: 'alice-project',
      });
      const updatedTask = await resources.updateTask(
        db,
        'alice',
        'alice-task',
        {
          ...aliceTaskPatch,
          title: 'Updated task',
        },
      );
      expect(updatedTask!.title).toBe('Updated task');
      expect(
        await resources.updateTask(db, 'bob', 'alice-task', {
          ...aliceTaskPatch,
        }),
      ).toBe(null);

      const attachment = {
        id: 'alice-attachment',
        objectKey: 'attachments/alice-attachment',
        fileName: 'report.csv',
        contentType: 'text/csv',
        size: 24,
        createdAt: new Date().toISOString(),
      };
      await resources.createAttachment(db, 'alice', 'alice-task', attachment);
      expect(
        (await resources.listTaskAttachments(db, 'alice', 'alice-task')).map(
          (row) => ({ ...row }),
        ),
      ).toEqual([
        {
          id: 'alice-attachment',
          fileName: 'report.csv',
          contentType: 'text/csv',
          size: 24,
          createdAt: attachment.createdAt,
        },
      ]);
      expect(
        await resources.listTaskAttachments(db, 'bob', 'alice-task'),
      ).toEqual([]);
      expect(await resources.findAttachment(db, 'bob', attachment.id)).toBe(
        null,
      );
      expect(await resources.deleteAttachment(db, 'bob', attachment.id)).toBe(
        false,
      );
      expect(
        await resources
          .findAttachment(db, 'alice', attachment.id)
          .then((item) => item?.objectKey),
      ).toBe(attachment.objectKey);
      expect(await resources.deleteAttachment(db, 'alice', attachment.id)).toBe(
        true,
      );

      expect(
        await resources
          .updateProject(db, 'alice', 'alice-project', {
            name: 'Updated project',
            color: 'green',
            archived: true,
          })
          .then((project) => project?.name),
      ).toBe('Updated project');
      expect(await resources.deleteProject(db, 'alice', 'alice-project')).toBe(
        true,
      );
      expect(
        (await resources.findTask(db, 'alice', 'alice-task'))!.projectId,
      ).toBe(null);
      expect(await resources.deleteTask(db, 'alice', 'alice-task')).toBe(true);
      expect(await resources.findTask(db, 'alice', 'alice-task')).toBe(null);
    } finally {
      database.close();
    }
  });

  it('subtasks move between parents and cannot cross owners or projects', async () => {
    const { database, db } = await createDatabase();
    try {
      addUser(database, 'alice', 'alice@example.com');
      addUser(database, 'bob', 'bob@example.com');
      await resources.createProject(db, 'alice', {
        id: 'project-one',
        name: 'One',
        color: 'blue',
      });
      await resources.createProject(db, 'alice', {
        id: 'project-two',
        name: 'Two',
        color: 'rose',
      });
      await resources.createProject(db, 'bob', {
        id: 'bob-project',
        name: 'Bob',
        color: 'green',
      });
      await resources.createTask(
        db,
        'alice',
        taskData('root-a', { projectId: 'project-one', position: 0 }),
      );
      await resources.createTask(
        db,
        'alice',
        taskData('root-b', { projectId: 'project-one', position: 1 }),
      );
      await resources.createTask(
        db,
        'alice',
        taskData('child', {
          projectId: 'project-one',
          parentId: 'root-a',
        }),
      );
      await resources.createTask(
        db,
        'bob',
        taskData('bob-root', { projectId: 'bob-project' }),
      );

      const roots = await resources.listTasks(db, 'alice', 'project-one');
      const child = roots.find((task) => task.id === 'child')!;
      const tree: any[] = [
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
              end_time: child.end_time,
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
        tree as any,
        { kind: 'subtask', taskId: 'root-a', subtaskId: 'child' },
        { kind: 'task', taskId: 'root-b', placement: 'inside' },
      );
      expect(moved).toBeTruthy();
      expect(moved![0].subtasks.length).toBe(0);
      expect(moved![1].subtasks[0].id).toBe('child');

      const updated = await resources.updateTask(db, 'alice', 'child', {
        title: child.title,
        notes: child.notes,
        projectId: child.projectId,
        parentId: 'root-b',
        date: child.date,
        time: child.time,
        end_time: child.end_time,
        completedAt: child.completedAt,
        position: 0,
      });
      expect(updated!.parentId).toBe('root-b');
      expect(
        (await resources.listTasks(db, 'alice', 'project-one')).find(
          (task) => task.id === 'child',
        )!.parentId,
      ).toBe('root-b');
      await expect(
        resources.updateTask(db, 'alice', 'child', {
          title: child.title,
          notes: child.notes,
          projectId: 'project-two',
          parentId: 'root-b',
          date: child.date,
          time: child.time,
          end_time: child.end_time,
          completedAt: child.completedAt,
          position: 0,
        }),
      ).rejects.toMatchObject({ status: 400 });
      await expect(
        resources.updateTask(db, 'alice', 'child', {
          title: child.title,
          notes: child.notes,
          projectId: 'project-one',
          parentId: 'bob-root',
          date: child.date,
          time: child.time,
          end_time: child.end_time,
          completedAt: child.completedAt,
          position: 0,
        }),
      ).rejects.toMatchObject({ status: 400 });
      expect(await resources.deleteTask(db, 'alice', 'root-b')).toBe(true);
      expect(await resources.findTask(db, 'alice', 'child')).toBe(null);

      await resources.createTask(
        db,
        'alice',
        taskData('root-c', { projectId: 'project-one' }),
      );
      await resources.createTask(
        db,
        'alice',
        taskData('grandchild-c', {
          projectId: 'project-one',
          parentId: 'root-c',
        }),
      );
      await resources.updateTask(db, 'alice', 'root-c', {
        title: 'root-c',
        notes: '',
        projectId: 'project-one',
        parentId: 'root-a',
        date: null,
        time: null,
        end_time: null,
        completedAt: null,
        position: 0,
      });
      expect(
        (await resources.findTask(db, 'alice', 'grandchild-c'))!.parentId,
      ).toBe('root-a');
    } finally {
      database.close();
    }
  });

  it('dates follow India time and task labels use 12-hour time', () => {
    expect(APP_TIME_ZONE).toBe('Asia/Kolkata');
    expect(dayKey(new Date('2026-02-01T18:29:59.000Z'))).toBe('2026-02-01');
    expect(dayKey(new Date('2026-02-01T18:30:00.000Z'))).toBe('2026-02-02');
    expect(scheduledInstant('2026-02-02', '00:00').toISOString()).toBe(
      '2026-02-01T18:30:00.000Z',
    );
    expect(scheduledInstant('2026-02-02', '23:59').toISOString()).toBe(
      '2026-02-02T18:29:00.000Z',
    );
    expect(formatTime('00:00')).toBe('12:00 AM');
    expect(formatTime('09:05')).toBe('9:05 AM');
    expect(formatTime('12:00')).toBe('12:00 PM');
    expect(formatTime('23:59')).toBe('11:59 PM');
    expect(taskDateLabel('2026-09-17', '2026-09-25')).toBe('17 Thu');
    expect(taskDateLabel('2026-10-02', '2026-09-25')).toBe('2 Oct Fri');
  });

  it('namespaced demo IDs remain valid for later task and project updates', () => {
    expect(
      projectWriteSchema.safeParse({
        id: 'user-1:demo:launch',
        name: 'Demo launch',
        color: 'green',
      }).success,
    ).toBe(true);
    expect(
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
    ).toBe(true);
  });

  it('attachment types, filenames, and stream size cap are enforced', async () => {
    expect(uploads.normalizeContentType('text/csv; charset=utf-8')).toBe(
      'text/csv',
    );
    expect(uploads.normalizeContentType('application/octet-stream')).toBe(null);
    expect(isPreviewableImageType('image/jpeg')).toBe(true);
    expect(isPreviewableImageType('image/svg+xml')).toBe(false);
    expect(uploads.safeFileName('../results.csv')).toBe('results.csv');
    expect(uploads.safeFileName('bad name.pdf')).toBe('badname.pdf');
    expect(uploads.assertUploadLength(String(MAX_ATTACHMENT_SIZE))).toBe(
      MAX_ATTACHMENT_SIZE,
    );
    expect(uploads.assertUploadLength(null)).toBe(null);
    expect(() =>
      uploads.assertUploadLength(String(MAX_ATTACHMENT_SIZE + 1)),
    ).toThrow(expect.objectContaining({ status: 413 }));
    expect(() => uploads.assertUploadLength('unknown')).toThrow(
      expect.objectContaining({ status: 400 }),
    );
    expect(() => uploads.assertUploadLength('0')).toThrow(
      expect.objectContaining({ status: 400 }),
    );
    expect(
      uploads.attachmentDisposition('Screenshot_20260923_010105.jpg', true),
    ).toMatch(/^inline;/);
    expect(
      uploads.attachmentDisposition('Screenshot_20260923_010105.jpg'),
    ).toMatch(/^attachment;/);

    function bodyOfSize(totalSize: number) {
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

    async function countBytes(stream: ReadableStream) {
      const reader = stream.getReader();
      let size = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) return size;
        size += (value as Uint8Array).byteLength;
      }
    }

    const originalFixedLengthStream = (globalThis as any).FixedLengthStream;
    (globalThis as any).FixedLengthStream = class extends TransformStream {
      constructor(length: number) {
        let size = 0;
        super({
          transform(chunk: Uint8Array, controller: any) {
            size += chunk.byteLength;
            if (size > length) throw new RangeError('Too many bytes');
            controller.enqueue(chunk);
          },
          flush() {
            if (size !== length)
              throw new RangeError('Unexpected stream length');
          },
        });
      }
    };
    try {
      const fixedLength = uploads.fixedLengthUploadStream(bodyOfSize(16), 16);
      expect(await countBytes(fixedLength)).toBe(16);
      await expect(
        countBytes(uploads.fixedLengthUploadStream(bodyOfSize(17), 16)),
      ).rejects.toThrow(RangeError);
      await expect(
        countBytes(uploads.fixedLengthUploadStream(bodyOfSize(15), 16)),
      ).rejects.toThrow(RangeError);
    } finally {
      if (originalFixedLengthStream === undefined)
        delete (globalThis as any).FixedLengthStream;
      else (globalThis as any).FixedLengthStream = originalFixedLengthStream;
    }

    const exactlyMaximum = uploads.limitUploadStream(
      bodyOfSize(MAX_ATTACHMENT_SIZE),
    );
    expect(await countBytes(exactlyMaximum.stream)).toBe(MAX_ATTACHMENT_SIZE);
    expect(exactlyMaximum.size()).toBe(MAX_ATTACHMENT_SIZE);

    const tooLarge = uploads.limitUploadStream(
      bodyOfSize(MAX_ATTACHMENT_SIZE + 1),
    );
    await expect(countBytes(tooLarge.stream)).rejects.toMatchObject({
      status: 413,
    });
  });
});

describe('writing', () => {
  it('adds creation times while preserving a previously chosen entry date', async () => {
    const { database, db } = await createDatabase(4);
    try {
      addUser(database, 'alice', 'alice@example.test');
      database
        .prepare(
          'INSERT INTO writing (id, user_id, content, entry_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(
          'dated-thought',
          'alice',
          'Keep this thought',
          '2020-01-01',
          '2026-09-30T19:05:00.000Z',
          '2026-10-02T12:00:00.000Z',
        );
      database.exec(await readFile(migrationPaths[4], 'utf8'));
      expect(
        await writingResources.findWriting(db, 'alice', 'dated-thought'),
      ).toMatchObject({
        content: 'Keep this thought',
        date: '2020-01-01',
        time: '00:35',
        createdAt: '2026-09-30T19:05:00.000Z',
        updatedAt: '2026-10-02T12:00:00.000Z',
      });
    } finally {
      database.close();
    }
  });
  it('backfills existing writing dates in the app timezone without changing content or ownership', async () => {
    const { database, db } = await createDatabase(3);
    try {
      addUser(database, 'alice', 'alice@example.test');
      database
        .prepare(
          'INSERT INTO writing (id, user_id, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
        )
        .run(
          'legacy-writing',
          'alice',
          'Keep my existing words',
          '2026-09-30T19:00:00.000Z',
          '2026-10-02T12:00:00.000Z',
        );
      database.exec(await readFile(migrationPaths[3], 'utf8'));
      database.exec(await readFile(migrationPaths[4], 'utf8'));
      expect(
        await writingResources.findWriting(db, 'alice', 'legacy-writing'),
      ).toMatchObject({
        content: 'Keep my existing words',
        date: '2026-10-01',
        time: '00:30',
        createdAt: '2026-09-30T19:00:00.000Z',
        updatedAt: '2026-10-02T12:00:00.000Z',
      });
      expect(
        await writingResources.findWriting(db, 'bob', 'legacy-writing'),
      ).toBeNull();
    } finally {
      database.close();
    }
  });
  it('keeps thoughts private, retries creation safely, and allows edits and deletion after 48 hours', async () => {
    const { database, db } = await createDatabase();
    try {
      addUser(database, 'alice', 'alice@example.test');
      addUser(database, 'bob', 'bob@example.test');
      const data = {
        id: 'old-thought',
        content: 'Something I noticed',
        createdAt: '2020-01-01T12:00:00.000Z',
      };
      const entry = await writingResources.createWriting(db, 'alice', data);
      expect(await writingResources.createWriting(db, 'alice', data)).toEqual(
        entry,
      );
      expect(await writingResources.listWriting(db, 'alice')).toHaveLength(1);
      expect(await writingResources.listWriting(db, 'bob')).toEqual([]);
      expect(
        await writingResources.findWriting(db, 'bob', entry.id),
      ).toBeNull();
      await expect(
        writingResources.createWriting(db, 'bob', data),
      ).rejects.toMatchObject({ status: 409 });
      await expect(
        writingResources.updateWriting(db, 'bob', entry.id, 'Foreign edit'),
      ).rejects.toMatchObject({ status: 404 });
      await expect(
        writingResources.deleteWriting(db, 'bob', entry.id),
      ).rejects.toMatchObject({ status: 404 });
      const saved = await writingResources.updateWriting(
        db,
        'alice',
        entry.id,
        'Revisited years later',
        '2026-09-15',
      );
      expect(saved.content).toBe('Revisited years later');
      expect(saved.date).toBe('2026-09-15');
      expect(saved.time).toBe('17:30');
      expect(
        await writingResources.updateWriting(
          db,
          'alice',
          entry.id,
          undefined,
          undefined,
          '09:15',
        ),
      ).toMatchObject({
        date: '2026-09-15',
        time: '09:15',
        content: 'Revisited years later',
        createdAt: data.createdAt,
      });
      expect(
        await writingResources.updateWriting(
          db,
          'alice',
          entry.id,
          undefined,
          '2026-08-12',
        ),
      ).toMatchObject({
        date: '2026-08-12',
        time: '09:15',
        content: 'Revisited years later',
      });
      expect(saved.createdAt).toBe(data.createdAt);
      await expect(
        writingResources.createWriting(db, 'alice', data),
      ).rejects.toMatchObject({ status: 409 });
      await writingResources.deleteWriting(db, 'alice', entry.id);
      expect(await writingResources.listWriting(db, 'alice')).toEqual([]);
    } finally {
      database.close();
    }
  });
});
