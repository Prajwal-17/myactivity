import assert from 'node:assert/strict';

const base = process.env.THREAD_TEST_URL || 'http://localhost:3000';
const json = { 'Content-Type': 'application/json' };
const request = (path, options = {}) => fetch(new URL(path, base), options);

assert.equal((await request('/api/workspace')).status, 401);
assert.equal((await request('/api/auth/sign-in/email', { method: 'POST', headers: json, body: '{}' })).status, 404);
const demo = await request('/api/demo', { method: 'POST', headers: json, body: '{}' });
assert.equal(demo.status, 201);
const cookie = demo.headers.get('set-cookie')?.split(';')[0];
assert.ok(cookie?.startsWith('thread_demo='));
const headers = { ...json, Cookie: cookie };
const me = await (await request('/api/me', { headers })).json();
assert.equal(me.user.isDemo, true);
let state = await (await request('/api/workspace', { headers })).json();
assert.ok(state.workspace.projects.length > 0);
assert.ok(state.workspace.tasks.length > 0);
const title = `D1 round trip ${crypto.randomUUID()}`;
const workspace = structuredClone(state.workspace);
workspace.tasks.push({
  id: crypto.randomUUID(), title, notes: '', projectId: null, done: false,
  date: null, time: null, status: 'todo', createdAt: Date.now(), completedAt: null, subtasks: [],
});
const body = JSON.stringify({ workspace, revision: state.revision });
const saved = await request('/api/workspace', { method: 'PUT', headers, body });
assert.equal(saved.status, 200);
assert.equal((await saved.json()).revision, state.revision + 1);
assert.equal((await request('/api/workspace', { method: 'PUT', headers, body })).status, 409);
state = await (await request('/api/workspace', { headers })).json();
assert.ok(state.workspace.tasks.some(task => task.title === title));
assert.equal((await request('/api/preferences', { method: 'PATCH', headers, body: JSON.stringify({ layout: 'board', sidebarCollapsed: true }) })).status, 200);
state = await (await request('/api/workspace', { headers })).json();
assert.deepEqual(state.preferences, { layout: 'board', sidebarCollapsed: true });
assert.equal((await request('/api/logout', { method: 'POST', headers, body: '{}' })).status, 200);
assert.equal((await request('/api/workspace', { headers })).status, 401);
console.log('Thread API: Google-only account login, demo, D1 round trip, CAS conflict, preferences and logout passed.');
