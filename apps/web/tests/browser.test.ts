import { spawn, type ChildProcess } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { checkDarkPalettePreview } from './visual-checks.browser.ts';

// Keep the existing browser assertions, but let Vitest own servers and cleanup.
// Each run gets disposable D1/R2 state; no running app or credentials are needed.
const root = path.resolve(import.meta.dirname, '..');
const children = new Set<ChildProcess>();
const env: NodeJS.ProcessEnv = {
  ...process.env,
  WRANGLER_SEND_METRICS: 'false',
};
for (const key of ['SCHEDULE_ONLY', 'EDITOR_ONLY', 'EDITOR_WIDTHS']) {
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
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No local port');
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return address.port;
}

async function ready(job: ReturnType<typeof start>) {
  const deadline = Date.now() + 240000;
  while (Date.now() < deadline) {
    if (job.child.exitCode !== null || job.child.signalCode !== null) {
      await job.done;
      throw new Error(
        `Server exited before becoming ready. Log: ${job.logPath}`,
      );
    }
    try {
      const response = await fetch(`${base}/sign-in`, {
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
    base = `http://127.0.0.1:${listenPort}`;
    // The opt-in must be disabled by every production build.
    await run('build', 'pnpm', ['build'], {
      MYACTIVITY_LOCAL_DEV: '1',
      NODE_ENV: 'production',
    });
    const config = JSON.parse(
      await readFile(path.join(root, 'dist/server/wrangler.json'), 'utf8'),
    );
    delete config.configPath;
    delete config.userConfigPath;
    config.main = path.join(root, 'dist/server/index.js');
    config.assets.directory = path.join(root, 'dist/client');
    config.d1_databases = [
      {
        binding: 'DB',
        database_name: 'myactivity-test',
        database_id: '00000000-0000-0000-0000-000000000000',
        remote: false,
      },
    ];
    config.r2_buckets = [
      { binding: 'FILES', bucket_name: 'myactivity-test', remote: false },
    ];
    config.vars = {
      BETTER_AUTH_URL: base,
      BETTER_AUTH_SECRET: 'test-only-placeholder-not-a-real-secret',
      OWNER_EMAILS: 'guard@example.test',
      LOCAL_DEV_MODE: 'isolated-local',
      NODE_ENV: 'development',
    };
    const configPath = path.join(state, 'wrangler.json');
    await writeFile(configPath, JSON.stringify(config));
    await ready(
      start('production-server', 'pnpm', [
        'exec',
        'wrangler',
        'dev',
        '--config',
        configPath,
        '--local',
        '--ip',
        '127.0.0.1',
        '--port',
        String(listenPort),
        '--inspector-port',
        '0',
        '--persist-to',
        path.join(state, 'data'),
      ]),
    );
  }, 600000);
  afterAll(cleanup, 30000);

  test('dark palettes', async () => {
    const browser = await chromium.launch({
      executablePath: env.BROWSER_EXECUTABLE_PATH,
    });
    try {
      for (const width of [280, 375, 1440]) {
        const context = await browser.newContext({
          viewport: { width, height: width === 280 ? 480 : 800 },
          serviceWorkers: 'block',
        });
        const page = await context.newPage();
        await page.route('**/api/**', (route) => {
          const pathname = new URL(route.request().url()).pathname;
          return route.fulfill({
            json:
              pathname === '/api/me'
                ? {
                    user: {
                      id: 'appearance',
                      email: 'appearance@example.test',
                    },
                  }
                : { projects: [], tasks: [] },
          });
        });
        await page.goto(base + '/calendar?view=week');
        await page.locator('.app-shell').waitFor();
        await checkDarkPalettePreview(page);
        await context.close();
      }
    } finally {
      await browser.close();
    }
  }, 90000);

  for (const suite of [
    'production-auth',
    'editor',
    'startup',
    'week',
    'task-links',
    'attachments',
    'pwa',
    'keyboard',
    'commands',
    'calendar-grid',
    'calendar-all-day',
    'dialog-density',
    'responsive-surfaces',
    'calendar-month',
    'calendar-agenda',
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
  test('week-layout', async () => {
    console.log(
      await run('week-layout', process.execPath, ['tests/week.browser.ts'], {
        BROWSER_BASE_URL: base,
        WEEK_LAYOUT_ONLY: '1',
      }),
    );
  }, 330000);
  test('schedule', async () => {
    console.log(
      await run('schedule', process.execPath, ['tests/editor.browser.ts'], {
        BROWSER_BASE_URL: base,
        SCHEDULE_ONLY: '1',
      }),
    );
  }, 330000);
});

describe('local browser', { concurrent: false }, () => {
  beforeAll(async () => {
    state = await mkdtemp(path.join(tmpdir(), 'myactivity-local-tests-'));
    const listenPort = await port();
    base = `http://127.0.0.1:${listenPort}`;
    const localEnv = {
      MYACTIVITY_LOCAL_DEV: '1',
      MYACTIVITY_LOCAL_STATE: state,
      NODE_ENV: 'development',
    };
    await run(
      'migrate',
      'pnpm',
      [
        'exec',
        'wrangler',
        'd1',
        'migrations',
        'apply',
        'DB',
        '--local',
        '--config',
        'dev-local/wrangler.jsonc',
        '--persist-to',
        state,
      ],
      localEnv,
    );
    await ready(
      start(
        'local-server',
        'pnpm',
        ['exec', 'vite', '--host', '127.0.0.1', '--port', String(listenPort)],
        localEnv,
      ),
    );
  }, 600000);
  afterAll(cleanup, 30000);

  for (const suite of [
    'local-dev',
    'local-features',
    'copy-ui',
    'workspace-performance',
    'realtime',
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
