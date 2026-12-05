import { spawn, type ChildProcess } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';

// Keep the existing browser assertions, but let Vitest own servers and cleanup.
// Each run gets disposable D1/R2 state; no running app or credentials are needed.
const root = path.resolve(import.meta.dirname, '..');
const children = new Set<ChildProcess>();
const env: NodeJS.ProcessEnv = {
  ...process.env,
  WRANGLER_SEND_METRICS: 'false',
};
for (const key of [
  'SCHEDULE_ONLY',
  'EDITOR_ONLY',
  'EDITOR_WIDTHS',
  'DESCRIPTION_ONLY',
]) {
  delete env[key];
}
let state: string;
let base: string;
let logNumber = 0;

function stop(child: ChildProcess) {
  if (!child.pid) return;
  if (process.platform === 'win32') {
    spawn('taskkill', ['/pid', String(child.pid), '/T', '/F']);
  } else {
    try {
      process.kill(-child.pid, 'SIGKILL');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error;
    }
  }
}

function start(label: string, command: string, args: string[], overrides = {}) {
  const logPath = path.join(
    root,
    'outputs/test-runner',
    `${++logNumber}-${label}.log`,
  );
  const log = createWriteStream(logPath);
  const child = spawn(command, args, {
    cwd: root,
    env: { ...env, ...overrides },
    detached: process.platform !== 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.add(child);
  let output = '';
  for (const stream of [child.stdout, child.stderr]) {
    stream?.on('data', (chunk: Buffer) => {
      log.write(chunk);
      output = (output + chunk).slice(-20000);
    });
  }
  const done = new Promise<string>((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (code, signal) => {
      log.end();
      children.delete(child);
      if (code === 0) resolve(output);
      else
        reject(
          new Error(
            `${label} exited ${code ?? signal}. Log: ${logPath}\n${output}`,
          ),
        );
    });
  });
  // A server may fail before readiness polling attaches its handler.
  void done.catch(() => {});
  return { child, done, logPath };
}

async function run(
  label: string,
  command: string,
  args: string[],
  overrides = {},
) {
  const job = start(label, command, args, overrides);
  const timer = setTimeout(() => stop(job.child), 300000);
  try {
    return await job.done;
  } finally {
    clearTimeout(timer);
  }
}

async function port() {
  const server = createServer();
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, 'localhost', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No local port');
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return address.port;
}

async function ready(job: ReturnType<typeof start>, url = base + '/sign-in') {
  const deadline = Date.now() + 240000;
  while (Date.now() < deadline) {
    if (job.child.exitCode !== null || job.child.signalCode !== null) {
      await job.done;
      throw new Error(
        `Server exited before becoming ready. Log: ${job.logPath}`,
      );
    }
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(10000),
      });
      await response.text();
      if (response.ok) return;
    } catch {
      // Wait for Worker startup and the first Vite compilation.
    }
    await delay(250);
  }
  throw new Error(`Server did not become ready. Log: ${job.logPath}`);
}

async function cleanup() {
  const running = [...children];
  for (const child of running) stop(child);
  await Promise.all(
    running.map(
      (child) =>
        new Promise<void>((resolve) => {
          if (child.exitCode !== null || child.signalCode !== null) resolve();
          else child.once('close', () => resolve());
        }),
    ),
  );
  if (state) await rm(state, { recursive: true, force: true });
}

beforeAll(async () => {
  await mkdir(path.join(root, 'outputs/test-runner'), { recursive: true });
  // Fail early with Playwright's install instructions if Chromium is missing.
  const browser = await chromium.launch({
    executablePath: env.BROWSER_EXECUTABLE_PATH,
  });
  await browser.close();
}, 30000);

describe('production browser', { concurrent: false }, () => {
  beforeAll(async () => {
    state = await mkdtemp(path.join(tmpdir(), 'myactivity-production-tests-'));
    const listenPort = await port();
    base = `http://localhost:${listenPort}`;
    const workerPort = await port();
    const workerOrigin = `http://localhost:${workerPort}`;
    // The opt-in must be disabled by every production build.
    await run('build', 'pnpm', ['-w', 'build:production'], {
      MYACTIVITY_LOCAL_DEV: '1',
      NODE_ENV: 'production',
    });
    const envFile = path.join(state, 'test.env');
    await writeFile(
      envFile,
      [
        'BETTER_AUTH_URL=' + base,
        'BETTER_AUTH_SECRET=test-only-placeholder-not-a-real-secret',
        'OWNER_EMAILS=guard@example.test',
        'LOCAL_DEV_MODE=isolated-local',
        'NODE_ENV=development',
      ].join('\n'),
    );
    await ready(
      start('production-server', 'pnpm', [
        '--filter',
        '@myactivity/backend',
        'exec',
        'wrangler',
        'dev',
        '--env-file',
        envFile,
        '--local',
        '--ip',
        'localhost',
        '--port',
        String(workerPort),
        '--host',
        `localhost:${listenPort}`,
        '--inspector-port',
        '0',
        '--persist-to',
        path.join(state, 'data'),
      ]),
      workerOrigin + '/health',
    );
    await ready(
      start('production-web', 'pnpm', ['exec', 'vite', 'preview'], {
        MYACTIVITY_WEB_PORT: String(listenPort),
        MYACTIVITY_PREVIEW_WORKER_ORIGIN: workerOrigin,
      }),
    );
  }, 600000);
  afterAll(cleanup, 30000);

  for (const suite of [
    'production-auth',
    'editor',
    'startup',
    'week',
    'task-links',
    'task-row',
    'task-drag',
    'attachments',
    'shared-styles',
    'pwa',
    'keyboard',
    'commands',
  ]) {
    test(
      suite,
      async () => {
        console.log(
          await run(suite, process.execPath, [`tests/${suite}.browser.ts`], {
            BROWSER_BASE_URL: base,
          }),
        );
      },
      330000,
    );
  }
  test('schedule', async () => {
    console.log(
      await run('schedule', process.execPath, ['tests/editor.browser.ts'], {
        BROWSER_BASE_URL: base,
        SCHEDULE_ONLY: '1',
      }),
    );
  }, 330000);
  test('description', async () => {
    console.log(
      await run('description', process.execPath, ['tests/editor.browser.ts'], {
        BROWSER_BASE_URL: base,
        DESCRIPTION_ONLY: '1',
      }),
    );
  }, 330000);
});

describe('local browser', { concurrent: false }, () => {
  beforeAll(async () => {
    state = await mkdtemp(path.join(tmpdir(), 'myactivity-local-tests-'));
    const listenPort = await port();
    base = `http://localhost:${listenPort}`;
    const workerPort = await port();
    const workerOrigin = 'http://localhost:' + workerPort;
    const localEnv = {
      MYACTIVITY_LOCAL_DEV: '1',
      MYACTIVITY_LOCAL_STATE: state,
      MYACTIVITY_WORKER_PORT: String(workerPort),
      MYACTIVITY_WORKER_ORIGIN: workerOrigin,
      NODE_ENV: 'development',
    };
    await ready(
      start(
        'local-worker',
        'pnpm',
        ['--filter', '@myactivity/backend', 'dev:local'],
        localEnv,
      ),
      workerOrigin + '/health',
    );
    await ready(
      start(
        'local-web',
        'pnpm',
        ['exec', 'vite', '--port', String(listenPort)],
        localEnv,
      ),
    );
  }, 600000);
  afterAll(cleanup, 30000);

  for (const suite of [
    'local-dev',
    'local-features',
    'project-workflows',
    'project-headings',
    'archived-projects',
    'trash',
    'task-context-menu',
    'task-selection',
    'bottom-bar',
  ]) {
    test(
      suite,
      async () => {
        console.log(
          await run(suite, process.execPath, [`tests/${suite}.browser.ts`], {
            BROWSER_BASE_URL: base,
          }),
        );
      },
      330000,
    );
  }
});
