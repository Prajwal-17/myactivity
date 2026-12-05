import { afterEach, describe, expect, it, vi } from 'vitest';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { projectWriteSchema, taskWriteSchema } from '@myactivity/shared/domain';
import { developmentSeed, seedDevelopment } from '../scripts/seed';

const now = new Date('2026-12-31T20:00:00Z');
type Sample = ReturnType<typeof developmentSeed>;

function backend() {
  const projects = new Map<string, Sample['projects'][number]>();
  const tasks = new Map<string, Sample['tasks'][number]>();
  const trash = new Map<string, Sample['tasks'][number]>();
  const calls: { path: string; method: string }[] = [];
  let failAfter: number | undefined;
  let writes = 0;
  let signedOut = 0;
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    const path = url.pathname + url.search;
    const method = init?.method ?? 'GET';
    calls.push({ path, method });
    expect(init?.redirect).toBe('error');
    expect(new Headers(init?.headers).get('Origin')).toBe(url.origin);
    const json = (value: unknown, status = 200) =>
      Response.json(value, { status });
    if (path === '/api/auth/local')
      return method === 'GET'
        ? json({ enabled: true })
        : json({ token: 'test-session', user: { id: 'test-user' } });
    expect(new Headers(init?.headers).get('Authorization')).toBe(
      'Bearer test-session',
    );
    expect(new Headers(init?.headers).get('X-MyActivity-Account')).toBe(
      'test-user',
    );
    if (path === '/api/auth/sign-out') {
      signedOut++;
      return json({ success: true });
    }
    if (method === 'GET') {
      if (path === '/api/projects')
        return json({ projects: [...projects.values()] });
      if (path === '/api/tasks') return json({ tasks: [...tasks.values()] });
      if (path === '/api/tasks?view=trash')
        return json({ tasks: [...trash.values()] });
    }
    if (method === 'POST') {
      if (writes++ === failAfter) return json({ error: 'Interrupted' }, 503);
      const body = JSON.parse(String(init?.body));
      if (path === '/api/projects') {
        const project = projectWriteSchema.parse(body);
        expect(projects.has(project.id)).toBe(false);
        projects.set(project.id, project);
        return json({ project }, 201);
      }
      if (path === '/api/tasks') {
        const task = taskWriteSchema.parse(body);
        expect(tasks.has(task.id) || trash.has(task.id)).toBe(false);
        if (task.parentId) {
          expect(tasks.get(task.parentId)?.projectId).toBe(task.projectId);
          expect(tasks.get(task.parentId)?.parentId).toBe(null);
        }
        tasks.set(task.id, task);
        return json({ task }, 201);
      }
    }
    throw new Error('Unexpected request: ' + path);
  };
  return {
    projects,
    tasks,
    trash,
    calls,
    fetcher,
    interruptAfter(count: number) {
      failAfter = count;
    },
    get signedOut() {
      return signedOut;
    },
  };
}

afterEach(() => vi.unstubAllEnvs());

describe('development dummy data', () => {
  it('can add a large varied dataset without duplicating it on retry', async () => {
    const api = backend();
    const first = await seedDevelopment({
      fetcher: api.fetcher,
      now,
      large: true,
    });
    expect(first.projects).toBe(14);
    expect(first.tasks).toBeGreaterThan(150);
    const sample = [...api.tasks.values()];
    expect(sample.some((task) => task.parentId)).toBe(true);
    expect(sample.some((task) => task.completedAt)).toBe(true);
    expect(sample.some((task) => task.undatedList === 'someday')).toBe(true);
    const second = await seedDevelopment({
      fetcher: api.fetcher,
      now,
      large: true,
    });
    expect(second.projects).toBe(0);
    expect(second.tasks).toBe(0);
  });

  it('runs through the CLI loader and refuses a remote target', () => {
    const result = spawnSync(
      process.execPath,
      [
        '--import',
        'tsx',
        fileURLToPath(new URL('../scripts/seed.ts', import.meta.url).href),
        '--url',
        'https://myactivity.prajwal.sh',
      ],
      { encoding: 'utf8', timeout: 30000 },
    );
    expect(result.error).toBeUndefined();
    expect(result.status).toBe(1);
    expect(result.stderr.trim()).toBe(
      'Seeding requires an isolated HTTP loopback development backend.',
    );
  });

  it('uses valid account-specific IDs and the planner timezone across year boundaries', () => {
    const a = developmentSeed('first-account', now);
    const b = developmentSeed('other-account', now);
    expect(developmentSeed('first-account', now)).toEqual(a);
    const ids = new Set([...a.projects, ...a.tasks].map((row) => row.id));
    expect(b.projects.every((row) => !ids.has(row.id))).toBe(true);
    expect(b.tasks.every((row) => !ids.has(row.id))).toBe(true);
    expect(a.tasks.find((row) => row.id.endsWith(':today'))?.date).toBe(
      '2027-01-01',
    );
    expect(a.tasks.find((row) => row.id.endsWith(':tomorrow'))?.date).toBe(
      '2027-01-02',
    );
    expect(a.tasks.find((row) => row.id.endsWith(':overdue'))?.date).toBe(
      '2026-12-30',
    );
    expect(a.tasks.some((row) => row.parentId && row.completedAt)).toBe(true);
    expect(a.projects.some((row) => row.archived)).toBe(true);
  });

  it('resumes interrupted seeding without overwriting edits, moves, or Trash', async () => {
    const api = backend();
    api.interruptAfter(7);
    await expect(
      seedDevelopment({ fetcher: api.fetcher, now }),
    ).rejects.toThrow('503');
    expect(api.signedOut).toBe(1);
    const parent = [...api.tasks.values()].find((row) =>
      row.id.endsWith(':today'),
    )!;
    parent.title = 'My edited task';
    parent.projectId = null;
    const result = await seedDevelopment({ fetcher: api.fetcher, now });
    expect(result.projects).toBe(0);
    expect(result.tasks).toBeGreaterThan(0);
    expect(api.tasks.get(parent.id)?.title).toBe('My edited task');
    expect(
      [...api.tasks.values()]
        .filter((row) => row.parentId === parent.id)
        .every((row) => row.projectId === null),
    ).toBe(true);
    api.tasks.delete(parent.id);
    api.trash.set(parent.id, parent);
    const child = [...api.tasks.values()].find(
      (row) => row.parentId === parent.id,
    )!;
    api.tasks.delete(child.id);
    expect(await seedDevelopment({ fetcher: api.fetcher, now })).toMatchObject({
      projects: 0,
      tasks: 0,
    });
    expect(api.tasks.has(parent.id)).toBe(false);
    expect(api.tasks.has(child.id)).toBe(false);
    expect(api.signedOut).toBe(3);
  });

  it('rejects production and non-loopback targets before making a request', async () => {
    const fetcher = vi.fn<typeof fetch>();
    for (const url of [
      'https://myactivity.prajwal.sh',
      'http://example.com',
      'https://localhost',
      'http://localhost/api',
      'http://user:password@localhost',
      'http://localhost?proxy=production',
    ])
      await expect(seedDevelopment({ url, fetcher })).rejects.toThrow(
        'isolated HTTP loopback',
      );
    vi.stubEnv('NODE_ENV', 'production');
    await expect(seedDevelopment({ fetcher })).rejects.toThrow(
      'isolated HTTP loopback',
    );
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('requires the isolated backend gate before signing in or writing', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json({ enabled: false }));
    await expect(seedDevelopment({ fetcher })).rejects.toThrow(
      'pnpm dev:local',
    );
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][1]?.method).toBe('GET');
  });
});
