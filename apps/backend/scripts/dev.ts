import { spawnSync } from 'node:child_process';
import { developmentApiOrigin } from '@myactivity/shared/api/development';
import { expoDevOrigins } from './expo-dev-origins.ts';

const isolated = process.argv.includes('--isolated');
const built = process.argv.includes('--built');
if (isolated && process.env.NODE_ENV === 'production')
  throw new Error('Local sign-in cannot run in production.');

const port = process.env.MYACTIVITY_WORKER_PORT ?? '8787';
const state = process.env.MYACTIVITY_LOCAL_STATE ?? '.wrangler/local-dev';
const config = isolated ? 'dev-local/wrangler.jsonc' : 'wrangler.jsonc';

function wrangler(args: string[]) {
  const result = spawnSync('pnpm', ['exec', 'wrangler', ...args], {
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (isolated || built)
  wrangler([
    'd1',
    'migrations',
    'apply',
    'MYACTIVITY_DB',
    '--local',
    '--config',
    config,
    ...(isolated ? ['--persist-to', state] : []),
  ]);

const origins = isolated
  ? [
      'http://localhost:8081',
      'http://127.0.0.1:8081',
      'http://[::1]:8081',
      developmentApiOrigin,
      ...(process.env.MYACTIVITY_LAN_ORIGIN
        ? [process.env.MYACTIVITY_LAN_ORIGIN]
        : []),
    ]
  : expoDevOrigins();

wrangler([
  'dev',
  '--local',
  '--config',
  config,
  '--ip',
  'localhost',
  '--port',
  port,
  ...(!isolated
    ? [
        '--host',
        process.env.MYACTIVITY_DEV_HOST ??
          `localhost:${process.env.MYACTIVITY_WEB_PORT ?? (built ? '4173' : '5173')}`,
      ]
    : []),
  '--inspector-port',
  '0',
  '--define',
  '__DEV_CLIENT_ORIGINS__:' + JSON.stringify(origins),
  ...(isolated
    ? ['--persist-to', state]
    : built
      ? []
      : ['--assets', '../web/public']),
]);
