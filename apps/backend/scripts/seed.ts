import { createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  colors,
  projectWriteSchema,
  taskWriteSchema,
} from '@myactivity/shared/domain';
import { dayKey, shiftDay } from '@myactivity/shared/domain/dates';

type SeedTask = ReturnType<typeof taskWriteSchema.parse>;
type ExistingTask = Pick<SeedTask, 'id' | 'projectId' | 'parentId'>;

export function developmentSeed(
  userId: string,
  now = new Date(),
  large = false,
) {
  const prefix = `seed:${createHash('sha256').update(userId).digest('hex').slice(0, 16)}:`;
  const id = (name: string) => prefix + name;
  const today = dayKey(now);
  const projects = [
    ['work', 'Website launch', 'A sample project with notes and a checklist.'],
    ['home', 'Home and errands', 'Small tasks for the week ahead.'],
    ['learn', 'Reading list', 'Ideas to explore whenever there is time.'],
    ['archive', 'Last month', 'An archived project for testing recovery.'],
  ].map(([key, name, description], index) =>
    projectWriteSchema.parse({
      id: id(key),
      name,
      description,
      color: 'blue',
      archived: key === 'archive',
      position: (index + 1) * 1024,
    }),
  );
  let position = 0;
  const task = (key: string, title: string, extra: Partial<SeedTask> = {}) =>
    taskWriteSchema.parse({
      id: id(key),
      title,
      notes: '',
      projectId: null,
      parentId: null,
      date: null,
      time: null,
      completedAt: null,
      position: (position += 1024),
      ...extra,
    });
  const tasks = [
    task('capture', 'Capture an idea for later'),
    task('someday', 'Plan a weekend away', {
      notes: 'A place for ideas without a date.',
      undatedList: 'someday',
    }),
    task('today', 'Review the launch plan', {
      projectId: id('work'),
      date: today,
      notes:
        '## Launch checklist\n\n- [x] Gather feedback\n- [ ] Review the final copy\n\nKeep the first release focused on the essentials.',
    }),
    task('copy', 'Review the homepage copy', {
      parentId: id('today'),
      projectId: id('work'),
    }),
    task('feedback', 'Collect feedback from the team', {
      parentId: id('today'),
      projectId: id('work'),
      completedAt: now.toISOString(),
    }),
    task('tomorrow', 'Pick up groceries', {
      projectId: id('home'),
      date: shiftDay(today, 1),
    }),
    task('next-week', 'Share the first website preview', {
      projectId: id('work'),
      date: shiftDay(today, 7),
      time: '10:30',
    }),
    task('overdue', 'Book a dental appointment', { date: shiftDay(today, -2) }),
    task('anytime', 'Read a chapter of the current book', {
      projectId: id('learn'),
    }),
    task('errand', 'Replace the desk lamp', { projectId: id('home') }),
    task(
      'long-title',
      'Explore how longer task titles wrap in a narrow workspace without hiding the task actions',
      { projectId: id('work') },
    ),
    task('done', 'Organize the project notes', {
      projectId: id('work'),
      date: today,
      completedAt: now.toISOString(),
    }),
    task('done-earlier', 'Finish the weekly review', {
      completedAt: new Date(now.getTime() - 86400000).toISOString(),
    }),
    task('archived', 'Keep the previous launch notes', {
      projectId: id('archive'),
    }),
  ];
  if (large) {
    const collections = [
      [
        'Product roadmap',
        [
          'Interview customers',
          'Review feature requests',
          'Define the next milestone',
          'Sketch the onboarding flow',
          'Prioritize accessibility fixes',
          'Write release notes',
          'Review product metrics',
          'Plan the next sprint',
          'Prepare a demo',
          'Update the roadmap',
        ],
      ],
      [
        'Engineering',
        [
          'Investigate slow startup',
          'Review dependency updates',
          'Document the API',
          'Add error monitoring',
          'Review offline recovery',
          'Improve test fixtures',
          'Audit database indexes',
          'Refactor the sync queue',
          'Check backup restoration',
          'Review deployment logs',
        ],
      ],
      [
        'Personal finance',
        [
          'Review monthly spending',
          'Set a savings target',
          'Check subscription renewals',
          'Organize receipts',
          'Update the budget',
          'Compare insurance plans',
          'Plan an emergency fund',
          'Review recurring payments',
          'File tax documents',
          'Schedule a finance review',
        ],
      ],
      [
        'Health and fitness',
        [
          'Book a health checkup',
          'Plan three workouts',
          'Try a new walking route',
          'Prepare a balanced lunch',
          'Track sleep for a week',
          'Stretch after work',
          'Schedule a rest day',
          'Refill the water bottle',
          'Review fitness goals',
          'Arrange a dental cleaning',
        ],
      ],
      [
        'Home projects',
        [
          'Organize the workspace',
          'Repair the loose shelf',
          'Sort old cables',
          'Clean the kitchen cabinets',
          'Replace a light bulb',
          'Plan a balcony garden',
          'Donate unused clothes',
          'Check household supplies',
          'Arrange the bookshelf',
          'Schedule a deep clean',
        ],
      ],
      [
        'Learning',
        [
          'Read a chapter on design',
          'Practice a new keyboard shortcut',
          'Watch a technical talk',
          'Build a small prototype',
          'Summarize an article',
          'Explore a new library',
          'Write down open questions',
          'Review language vocabulary',
          'Share useful notes',
          'Choose the next course',
        ],
      ],
      [
        'Travel plans',
        [
          'Choose a destination',
          'Compare train options',
          'Research places to stay',
          'Make a packing list',
          'Save local restaurants',
          'Plan a walking itinerary',
          'Check the weather forecast',
          'Set a travel budget',
          'Reserve accommodation',
          'Share the itinerary',
        ],
      ],
      [
        'Family and friends',
        [
          'Call a friend',
          'Plan a weekend lunch',
          'Remember upcoming birthdays',
          'Send a thank-you message',
          'Share recent photos',
          'Arrange a movie night',
          'Find a gift idea',
          'Plan a family visit',
          'Check in with a relative',
          'Choose a board game',
        ],
      ],
      [
        'Creative ideas',
        [
          'Collect visual references',
          'Outline a short story',
          'Take photos on a walk',
          'Experiment with a color palette',
          'Draft a personal essay',
          'Sketch an interface idea',
          'Make a playlist',
          'Practice a creative skill',
          'Review unfinished ideas',
          'Publish a small project',
        ],
      ],
      [
        'Admin and errands',
        [
          'Renew an important document',
          'Sort the mail',
          'Update emergency contacts',
          'Back up important files',
          'Review account security',
          'Return a package',
          'Schedule a repair',
          'Clean up downloads',
          'Organize warranties',
          'Make a shopping list',
        ],
      ],
    ] as const;
    collections.forEach(([name, titles], group) => {
      const projectId = id(`large-project-${group}`);
      projects.push(
        projectWriteSchema.parse({
          id: projectId,
          name,
          description: `Sample planning data for ${name.toLowerCase()}.`,
          color: colors[group % colors.length],
          position: (group + 5) * 1024,
        }),
      );
      titles.forEach((title, index) => {
        const key = `large-task-${group}-${index}`;
        const scheduled = index % 4 !== 3;
        tasks.push(
          task(key, title, {
            projectId,
            date: scheduled
              ? shiftDay(today, ((group * 3 + index) % 25) - 5)
              : null,
            time: scheduled && index % 5 === 0 ? '10:30' : null,
            completedAt: index % 7 === 6 ? now.toISOString() : null,
            notes:
              index % 3 === 0
                ? `## Next steps\n\n- [ ] Gather details\n- [ ] Decide what to do next\n\nSample notes for ${title.toLowerCase()}.`
                : '',
          }),
        );
        if (index === 0 || index === 4) {
          tasks.push(
            task(`${key}-a`, 'Gather the relevant details', {
              projectId,
              parentId: id(key),
            }),
          );
          tasks.push(
            task(`${key}-b`, 'Choose the next action', {
              projectId,
              parentId: id(key),
              completedAt: index === 4 ? now.toISOString() : null,
            }),
          );
        }
      });
    });
    [
      'Try a new recipe',
      'Explore a nearby park',
      'Make a reading list',
      'Plan a quiet weekend',
      'Learn a simple song',
      'Visit a local museum',
      'Try a new coffee shop',
      'Organize old photos',
      'Start a journal',
      'Find a volunteering opportunity',
      'Take a day trip',
      'Learn about gardening',
      'Write a letter',
      'Create a photo album',
      'Research a hobby',
    ].forEach((title, index) => {
      tasks.push(
        task(`large-someday-${index}`, title, { undatedList: 'someday' }),
      );
    });
  }
  return { projects, tasks };
}

export async function seedDevelopment({
  url = `http://localhost:${process.env.MYACTIVITY_WORKER_PORT ?? '8787'}`,
  email = 'demo@example.test',
  fetcher = fetch,
  now = new Date(),
  large = false,
}: {
  url?: string;
  email?: string;
  fetcher?: typeof fetch;
  now?: Date;
  large?: boolean;
} = {}) {
  const origin = new URL(url);
  if (
    process.env.NODE_ENV === 'production' ||
    origin.protocol !== 'http:' ||
    !['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname) ||
    origin.username ||
    origin.password ||
    origin.pathname !== '/' ||
    origin.search ||
    origin.hash
  )
    throw new Error(
      'Seeding requires an isolated HTTP loopback development backend.',
    );
  const address = email.trim().toLowerCase();
  if (address.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address))
    throw new Error('Provide a valid development email.');

  let token: string | undefined;
  let userId: string | undefined;
  async function request<T = unknown>(
    path: string,
    body?: unknown,
  ): Promise<T> {
    const response = await fetcher(new URL('/api' + path, origin), {
      method: body === undefined ? 'GET' : 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(30000),
      headers: {
        Origin: origin.origin,
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(userId ? { 'X-MyActivity-Account': userId } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (!response.ok)
      throw new Error(`Seed request ${path} failed (${response.status}).`);
    return response.json() as Promise<T>;
  }
  // No writes, credentials, or production configuration before this gate.
  if ((await request<{ enabled?: boolean }>('/auth/local')).enabled !== true)
    throw new Error('Run pnpm dev:local before seeding.');
  const identity = await request<{ token?: unknown; user?: { id?: unknown } }>(
    '/auth/local',
    { email: address, native: true },
  );
  if (
    typeof identity.token !== 'string' ||
    typeof identity.user?.id !== 'string'
  )
    throw new Error(
      'The isolated backend did not return a development session.',
    );
  token = identity.token;
  userId = identity.user.id;
  try {
    const [
      { projects: existingProjects },
      { tasks: existingTasks },
      { tasks: trashedTasks },
    ] = await Promise.all([
      request<{ projects: { id: string }[] }>('/projects'),
      request<{ tasks: ExistingTask[] }>('/tasks'),
      request<{ tasks: ExistingTask[] }>('/tasks?view=trash'),
    ]);
    const projectIds = new Set(existingProjects.map((row) => row.id));
    const taskIds = new Set(
      [...existingTasks, ...trashedTasks].map((row) => row.id),
    );
    const parents = new Map(existingTasks.map((row) => [row.id, row]));
    const trashedIds = new Set(trashedTasks.map((row) => row.id));
    const sample = developmentSeed(userId, now, large);
    let projects = 0;
    let tasks = 0;
    for (const project of sample.projects) {
      if (projectIds.has(project.id)) continue;
      await request('/projects', project);
      projects++;
    }
    for (const task of sample.tasks) {
      if (taskIds.has(task.id)) continue;
      // A sample parent may have been moved to Trash by the developer.
      if (task.parentId && trashedIds.has(task.parentId)) continue;
      const parent = task.parentId ? parents.get(task.parentId) : undefined;
      // Preserve a sample parent's edited destination and hierarchy on retry.
      if (parent?.parentId) continue;
      const saved = parent ? { ...task, projectId: parent.projectId } : task;
      await request('/tasks', saved);
      parents.set(saved.id, saved);
      tasks++;
    }
    return { email: address, projects, tasks };
  } finally {
    await request('/auth/sign-out', {});
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const { values } = parseArgs({
    options: {
      email: { type: 'string' },
      url: { type: 'string' },
      large: { type: 'boolean' },
    },
  });
  try {
    const result = await seedDevelopment(values);
    console.log(
      `Added ${result.projects} sample projects and ${result.tasks} tasks for ${result.email}. Existing work was preserved.`,
    );
    console.log(`Sign in with ${result.email} in pnpm dev:local.`);
  } catch (error) {
    console.error(
      error instanceof Error ? error.message : 'Development seeding failed.',
    );
    process.exitCode = 1;
  }
}
