// Scratch screenshot capture for the planner revamp. Deleted after use.
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import { dayKey, shiftDay } from '@myactivity/shared/domain/dates';

const root = path.resolve(import.meta.dirname);
const out = '/tmp/opencode/shots';
await mkdir(out, { recursive: true });
const state = await mkdtemp(path.join(tmpdir(), 'myactivity-shots-'));
const port = 3900 + Math.floor(Math.random() * 200);
const base = `http://127.0.0.1:${port}`;
const env = {
  ...process.env,
  MYACTIVITY_LOCAL_DEV: '1',
  MYACTIVITY_LOCAL_STATE: state,
  NODE_ENV: 'development',
  WRANGLER_SEND_METRICS: 'false',
};
const children = [];
function run(label, command, args) {
  const child = spawn(command, args, { cwd: root, env });
  children.push(child);
  return new Promise((resolve, reject) => {
    let output = '';
    child.stdout.on('data', (c) => (output += c));
    child.stderr.on('data', (c) => (output += c));
    child.on('close', (code) =>
      code === 0 ? resolve(output) : reject(new Error(label + ': ' + output.slice(-2000))),
    );
  });
}
const today = dayKey();
const uuid = () => crypto.randomUUID();

await run('migrate', 'pnpm', [
  'exec', 'wrangler', 'd1', 'migrations', 'apply', 'DB', '--local',
  '--config', 'dev-local/wrangler.jsonc', '--persist-to', state,
]);
const server = spawn('pnpm', ['exec', 'vite', '--host', '127.0.0.1', '--port', String(port)], {
  cwd: root, env,
});
children.push(server);
const deadline = Date.now() + 120000;
for (;;) {
  try {
    const response = await fetch(base + '/sign-in', { signal: AbortSignal.timeout(4000) });
    if (response.ok) break;
  } catch {}
  if (Date.now() > deadline) { console.error('server not ready'); process.exit(1); }
  await delay(500);
}

const browser = await chromium.launch({});
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  await page.goto(base + '/sign-in');
  await page.getByLabel('Local workspace email').fill(`shots-${Date.now()}@example.test`);
  await page.getByRole('button', { name: 'Open local workspace' }).click();
  await page.waitForURL('**/today');
  await page.getByRole('heading', { name: 'Today', exact: true }).waitFor();

  const origin = { origin: base };
  const projects = [
    { id: uuid(), name: 'Home refresh', color: 'blue', position: 0 },
    { id: uuid(), name: 'Launch checklist', color: 'orange', position: 1 },
    { id: uuid(), name: 'Old experiments', color: 'violet', archived: true, position: 2 },
  ];
  for (const project of projects) {
    const response = await context.request.post(base + '/api/projects', { data: project, headers: origin });
    if (response.status() !== 201) throw new Error('project ' + response.status() + ' ' + await response.text());
  }
  const home = projects[0].id;
  const launch = projects[1].id;
  const tasks = [
    { id: uuid(), title: 'Morning: plan the day', notes: '', parentId: null, projectId: null, date: today, dayPart: 'morning', time: null, end_time: null, completedAt: null, position: 0 },
    { id: uuid(), title: 'Afternoon: ship the blog post', notes: '', parentId: null, projectId: home, date: today, dayPart: 'afternoon', time: null, end_time: null, completedAt: null, position: 1 },
    { id: uuid(), title: 'Draft the announcement', notes: '', parentId: tasks_parent(home), projectId: null, date: null, dayPart: null, time: null, end_time: null, completedAt: null, position: 0 },
    { id: uuid(), title: 'Evening: read 20 pages', notes: '', parentId: null, projectId: null, date: today, dayPart: 'evening', time: null, end_time: null, completedAt: null, position: 2 },
    { id: uuid(), title: 'File the expense report', notes: '', parentId: null, projectId: null, date: shiftDay(today, -2), dayPart: null, time: null, end_time: null, completedAt: null, position: 3 },
    { id: uuid(), title: 'Pick paint samples', notes: '', parentId: null, projectId: home, date: shiftDay(today, 1), dayPart: 'morning', time: null, end_time: null, completedAt: null, position: 4 },
    { id: uuid(), title: 'Order shelf brackets', notes: '', parentId: null, projectId: home, date: shiftDay(today, 3), dayPart: null, time: null, end_time: null, completedAt: null, position: 5 },
    { id: uuid(), title: 'Write release notes', notes: '', parentId: null, projectId: launch, date: shiftDay(today, 2), dayPart: 'afternoon', time: null, end_time: null, completedAt: null, position: 6 },
    { id: uuid(), title: 'Book the demo call', notes: '', parentId: null, projectId: null, date: null, dayPart: null, time: null, end_time: null, completedAt: null, position: 7 },
    { id: uuid(), title: 'Archive stale drafts', notes: '', parentId: null, projectId: projects[2].id, date: today, dayPart: null, time: null, end_time: null, completedAt: null, position: 8 },
  ];
  function tasks_parent() { return null; }
  const parentId = tasks[2].id; // child of the afternoon task
  tasks[2] = { ...tasks[2], parentId: tasks[1].id };
  const child = { id: uuid(), title: 'Draft the announcement', notes: '', parentId: tasks[1].id, projectId: home, date: null, dayPart: null, time: null, end_time: null, completedAt: null, position: 0 };
  tasks.splice(3, 0, child);
  for (const task of tasks) {
    const response = await context.request.post(base + '/api/tasks', { data: task, headers: origin });
    if (response.status() !== 201) throw new Error('task ' + response.status() + ' ' + await response.text());
  }
  const notes = [
    { id: uuid(), title: 'Weekly review — Nov 29', body: 'What went well\n- Shipped the planner shell\n\nWhat to improve\n- Keep capture under five seconds', mutationId: uuid() },
    { id: uuid(), title: 'Apartment measurements', body: 'Desk wall 320cm\nShelf run 140cm\nCeiling 248cm', mutationId: uuid() },
    { id: uuid(), title: 'Reading queue', body: '1. The Pragmatic Programmer\n2. Thinking in Systems\n3. Deep Work (re-read)', mutationId: uuid() },
  ];
  for (const note of notes) {
    const response = await context.request.post(base + '/api/notes', { data: note, headers: origin });
    if (response.status() !== 201 && response.status() !== 200) throw new Error('note ' + response.status() + ' ' + await response.text());
  }
  await page.reload();
  await page.getByText('Morning: plan the day').first().waitFor();
  await delay(700);

  await page.screenshot({ path: out + '/01-today-desktop.png' });
  await page.goto(base + '/inbox');
  await page.getByRole('heading', { name: 'Inbox' }).waitFor();
  await delay(500);
  await page.screenshot({ path: out + '/02-inbox-desktop.png' });
  await page.goto(base + '/week');
  await page.getByRole('heading', { name: 'Upcoming' }).waitFor();
  await delay(500);
  await page.screenshot({ path: out + '/03-upcoming-desktop.png' });
  await page.goto(base + '/projects');
  await page.getByRole('heading', { name: 'Projects' }).waitFor();
  await delay(500);
  await page.screenshot({ path: out + '/04-projects-desktop.png' });
  await page.goto(base + '/notes');
  await page.getByRole('heading', { name: 'Notes' }).waitFor();
  await delay(500);
  await page.screenshot({ path: out + '/05-notes-desktop.png' });
  await page.goto(base + '/account');
  await page.waitForURL('**/account');
  await delay(600);
  await page.screenshot({ path: out + '/06-settings-desktop.png' });

  // Mobile surfaces
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
  });
  const mpage = await mobile.newPage();
  mpage.setDefaultTimeout(20000);
  await mpage.goto(base + '/sign-in');
  await mpage.getByLabel('Local workspace email').fill(`shots-m-${Date.now()}@example.test`);
  await mpage.getByRole('button', { name: 'Open local workspace' }).click();
  await mpage.waitForURL('**/today');
  await mpage.getByRole('heading', { name: 'Today', exact: true }).waitFor();
  await delay(700);
  await mpage.screenshot({ path: out + '/07-today-mobile.png' });
  await mpage.goto(base + '/notes');
  await mpage.getByRole('heading', { name: 'Notes' }).waitFor();
  await delay(500);
  await mpage.screenshot({ path: out + '/08-notes-mobile.png' });
  console.log('SHOTS-DONE');
} finally {
  for (const child of children) { try { child.kill('SIGKILL'); } catch {} }
  await browser.close().catch(() => {});
  await rm(state, { recursive: true, force: true }).catch(() => {});
}
