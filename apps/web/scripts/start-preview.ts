import { spawn } from 'node:child_process';

const origin =
  process.env.MYACTIVITY_PREVIEW_WORKER_ORIGIN ??
  process.env.MYACTIVITY_WORKER_ORIGIN ??
  `http://localhost:${process.env.MYACTIVITY_WORKER_PORT ?? '8787'}`;
const deadline = Date.now() + 60_000;

console.log(`Waiting for backend at ${origin}...`);
while (true) {
  try {
    const response = await fetch(new URL('/health', origin), {
      signal: AbortSignal.timeout(2_000),
    });
    if (response.ok) break;
  } catch {
    // The backend may still be starting or applying migrations.
  }
  if (Date.now() >= deadline)
    throw new Error(
      `Backend at ${origin} did not become ready within 60 seconds.`,
    );
  await new Promise((resolve) => setTimeout(resolve, 500));
}

const children = [
  spawn('pnpm', ['exec', 'vite', 'preview', '--outDir', 'dist-local'], {
    stdio: 'inherit',
  }),
  spawn('pnpm', ['exec', 'vite', '--config', 'vite.tunnel.config.ts'], {
    stdio: 'inherit',
  }),
];
let stopping = false;
function stop(code: number) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  process.exitCode = code;
}
for (const child of children) {
  child.on('error', (error) => {
    console.error(error);
    stop(1);
  });
  child.on('exit', (code, signal) => stop(signal ? 1 : (code ?? 1)));
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
