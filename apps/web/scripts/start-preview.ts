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

const child = spawn('pnpm', ['exec', 'vite', 'preview'], { stdio: 'inherit' });
child.on('error', (error) => {
  console.error(error);
  process.exitCode = 1;
});
child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exitCode = code ?? 1;
});
