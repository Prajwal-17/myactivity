// Local-only synthetic API for Expo web UI regression tests. No production credentials,
// OAuth provider, or production records are involved in this fixture.
import http from 'node:http';

export const today = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
}).format(new Date());
const user = {
  id: 'native-qa',
  name: 'Design audit',
  email: 'design-audit@example.test',
  emailVerified: true,
  image: null,
};
const initialProjects = [
  {
    id: 'mobile',
    name: 'Mobile redesign',
    color: 'violet',
    archived: false,
    position: 0,
  },
  {
    id: 'personal',
    name: 'Personal',
    color: 'green',
    archived: false,
    position: 1,
  },
];
const now = new Date().toISOString();
const initialTasks = [
  {
    id: 'review',
    title: 'Review the web app’s design patterns',
    projectId: 'mobile',
    date: today,
    time: '14:30',
    notes:
      '## Reference audit\nCompare typography, navigation, and task rows.\n\n- [x] Capture the populated Week\n- [ ] Verify keyboard behavior',
    position: 0,
  },
  {
    id: 'long',
    title:
      'Check a long task title with project metadata, scheduling, subtasks, and readable wrapping on a narrow phone screen',
    projectId: 'mobile',
    date: today,
    position: 1,
  },
  {
    id: 'child',
    title: 'Check both appearance modes',
    parentId: 'review',
    projectId: 'mobile',
    date: today,
    position: 0,
  },
  {
    id: 'plan',
    title: 'Plan tomorrow’s priorities',
    projectId: 'personal',
    date: today,
    position: 2,
  },
  {
    id: 'done',
    title: 'Confirm the shared color roles',
    projectId: 'mobile',
    date: today,
    completedAt: now,
    position: 3,
  },
  { id: 'someday', title: 'Explore a small weekend project', position: 4 },
  {
    id: 'later-child',
    title: 'Sketch the first idea',
    parentId: 'someday',
    position: 0,
  },
  {
    id: 'later-long',
    title:
      'Collect reference material for a longer task that wraps across several lines on a narrow phone',
    position: 5,
  },
].map((t) => ({
  notes: '',
  projectId: null,
  parentId: null,
  date: null,
  time: null,
  completedAt: null,
  createdAt: now,
  updatedAt: now,
  ...t,
}));
export async function startUiApi() {
  const projects = structuredClone(initialProjects);
  let tasks = structuredClone(initialTasks);
  const notes = {};
  const state = {
    auth: true,
    failWrites: false,
    failReads: false,
    start: null,
    requests: [],
  };
  function send(res, data, status = 200) {
    res.writeHead(status, {
      'content-type': 'application/json',
      'access-control-allow-origin': '*',
    });
    res.end(JSON.stringify(data));
  }
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1:4310');
    let body = '';
    for await (const chunk of req) body += chunk;
    const data = body ? JSON.parse(body) : {};
    state.requests.push({
      method: req.method,
      path: url.pathname,
      time: new Date().toISOString(),
    });
    if (url.pathname === '/__control') {
      if (req.method === 'POST') Object.assign(state, data);
      return send(res, { ...state, projects, tasks, notes });
    }
    if (url.pathname === '/api/auth/get-session')
      return send(
        res,
        state.auth
          ? {
              session: {
                id: 'fixture',
                token: 'fixture-token',
                userId: user.id,
                expiresAt: '2027-01-01T00:00:00Z',
                createdAt: now,
                updatedAt: now,
              },
              user,
            }
          : null,
      );
    if (url.pathname === '/api/auth/sign-out') {
      state.auth = false;
      return send(res, { success: true });
    }
    if (url.pathname === '/api/me')
      return send(
        res,
        state.auth ? { user } : { error: 'Please sign in.' },
        state.auth ? 200 : 401,
      );
    if (!state.auth) return send(res, { error: 'Please sign in.' }, 401);
    if (
      (req.method === 'GET' && state.failReads) ||
      (req.method !== 'GET' && state.failWrites)
    )
      return send(res, { error: 'Could not save. Please retry.' }, 503);
    if (url.pathname === '/api/projects' && req.method === 'GET')
      return send(res, { projects });
    if (url.pathname === '/api/tasks' && req.method === 'GET')
      return send(res, { tasks, hasAttachments: {} });
    if (/\/attachments$/.test(url.pathname))
      return send(res, { attachments: [] });
    if (url.pathname.startsWith('/api/weeks/')) {
      const weekStart = url.pathname.split('/').at(-1);
      const note = notes[weekStart] ?? {
        weekStart,
        plan: '',
        review: '',
        updatedAt: null,
      };
      if (req.method === 'PATCH')
        notes[weekStart] = {
          ...note,
          ...data,
          updatedAt: new Date().toISOString(),
        };
      return send(res, { weeklyNote: notes[weekStart] ?? note });
    }
    for (const [path, rows, key] of [
      ['projects', projects, 'project'],
      ['tasks', tasks, 'task'],
    ]) {
      if (url.pathname === '/api/' + path && req.method === 'POST') {
        const row =
          path === 'tasks' ? { createdAt: now, updatedAt: now, ...data } : data;
        rows.push(row);
        return send(res, { [key]: row }, 201);
      }
      if (url.pathname.startsWith('/api/' + path + '/')) {
        const id = decodeURIComponent(url.pathname.split('/').at(-1));
        const index = rows.findIndex((r) => r.id === id);
        if (index < 0) return send(res, { error: 'Not found.' }, 404);
        if (req.method === 'DELETE') {
          rows.splice(index, 1);
          if (path === 'projects')
            tasks.forEach((t) => {
              if (t.projectId === id) t.projectId = null;
            });
          return send(res, { success: true });
        }
        if (req.method === 'PATCH')
          Object.assign(rows[index], data, {
            updatedAt: new Date().toISOString(),
          });
        return send(res, { [key]: rows[index] });
      }
    }
    send(res, { error: 'Not found.' }, 404);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    state,
    projects,
    tasks,
    notes,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
