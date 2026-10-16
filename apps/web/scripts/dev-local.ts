// No credentials or production config are used by this command.
import { spawnSync } from 'node:child_process';

if (process.env.NODE_ENV === 'production') {
  throw new Error('Local sign-in cannot run in production.');
}
const env = {
  ...process.env,
  MYACTIVITY_LOCAL_DEV: '1',
  NODE_ENV: 'development' as const,
};
const migration = spawnSync(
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
    '.wrangler/local-dev',
  ],
  { env, stdio: 'inherit' },
);
if (migration.status !== 0) process.exit(migration.status ?? 1);
const server = spawnSync(
  'pnpm',
  ['exec', 'vinext', 'dev', '--hostname', '127.0.0.1'],
  {
    env,
    stdio: 'inherit',
  },
);
process.exit(server.status ?? 1);
