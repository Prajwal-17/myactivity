import { spawnSync } from 'node:child_process';
import { developmentApiOrigin } from '@myactivity/shared/api/development';
import { expoDevOrigins } from './expo-dev-origins.ts';

const isolated = process.argv.includes('--isolated');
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

if (isolated)
  wrangler([
    'd1',
    'migrations',
    'apply',
    'DB',
    '--local',
    '--config',
    config,
    '--persist-to',
    state,
  ]);

const origins = isolated
  ? [
      'http://localhost:8081',
      'http://127.0.0.1:8081',
      'http://[::1]:8081',
      developmentApiOrigin,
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
  '--inspector-port',
  '0',
  '--define',
  '__DEV_CLIENT_ORIGINS__:' + JSON.stringify(origins),
  ...(isolated ? ['--persist-to', state] : ['--assets', '../web/public']),
]);
