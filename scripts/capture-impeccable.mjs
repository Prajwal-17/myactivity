import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { load } from '../tests/load.mjs';

const { emptySnapshot, newTask, base } = await load('lib/core/types.ts');
const { prepareOperation } = await load('lib/core/engine.ts');
const { today, addDays } = await load('lib/core/dates.ts');

const current = today();
let server = emptySnapshot();
const command = (command) => {
  server = prepareOperation(server, command).snapshot;
};

for (const list of [
  {
    id: 'work',
    name: 'Work',
    color: '#858778',
    icon: 'briefcase',
    position: 1,
  },
  {
    id: 'personal',
    name: 'Personal',
    color: '#817873',
    icon: 'home',
    position: 2,
  },
  { id: 'qa', name: 'QA list', color: '#777781', icon: 'list', position: 3 },
]) {
  command({
    type: 'organization.put',
    entity: 'lists',
    value: {
      ...base(list.id),
      ...list,
      archived: false,
      showCompleted: false,
      sort: 'manual',
    },
  });
}

const fixtures = [
  ['brief', 'Review the product brief', 'work', addDays(current, -1), null],
  ['weekend', 'A few things for the weekend', 'personal', current, null],
  ['read', 'Read a chapter', 'personal', current, null],
  ['draft', 'Prepare the first draft', 'work', current, '10:30'],
  ['call', 'Call tomorrow at 8 pm', 'inbox', current, '14:17'],
  ['visible', 'Visible in both tabs', 'inbox', current, null],
];

for (const [
  index,
  [id, title, listId, plannedDate, plannedTime],
] of fixtures.entries()) {
  command({
    type: 'task.create',
    task: newTask(title, {
      id,
      listId,
      plannedDate,
      plannedTime,
      position: index * 100,
    }),
  });
}

for (const [index, title] of [
  'Outline the main sections',
  'Write the first draft',
].entries()) {
  command({
    type: 'task.create',
    task: newTask(title, {
      id: `draft-child-${index}`,
      parentId: 'draft',
      listId: 'work',
      position: index * 100,
    }),
  });
}

command({
  type: 'task.patch',
  ids: ['draft'],
  patch: {
    description: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Draft the outline and first pass. Focus on structure and key points. Keep it concise for now — polish later.',
            },
          ],
        },
      ],
    },
  },
});

await mkdir('.impeccable/review', { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1586, height: 992 },
  reducedMotion: 'reduce',
  serviceWorkers: 'block',
});

await context.route('**/api/auth/get-session', (route) =>
  route.fulfill({
    json: {
      session: {
        id: 'design-session',
        userId: 'design-owner',
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
      },
      user: {
        id: 'design-owner',
        name: 'Owen',
        email: 'owen@example.test',
        emailVerified: true,
      },
    },
  }),
);

await context.route('**/api/v2/**', (route) => {
  const path = new URL(route.request().url()).pathname;
  if (path === '/api/v2/snapshot') return route.fulfill({ json: server });
  if (path === '/api/v2/mutations')
    return route.fulfill({ json: { snapshot: server } });
  return route.fulfill({ status: 404, json: { error: 'Not found' } });
});

const page = await context.newPage();
await page.goto(process.env.TODO_TEST_URL ?? 'http://127.0.0.1:40263/', {
  waitUntil: 'networkidle',
});
await page.getByRole('heading', { name: 'Inbox', exact: true }).waitFor();
await page
  .getByRole('button', { name: 'Task: Prepare the first draft', exact: true })
  .click();
await page.getByLabel('Task title', { exact: true }).waitFor();
await page.screenshot({
  path: '.impeccable/review/hero-repro.png',
  animations: 'disabled',
});
await browser.close();
