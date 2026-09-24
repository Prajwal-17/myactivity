import assert from 'node:assert/strict';

const base = process.env.THREAD_TEST_URL || 'http://localhost:3000';
const json = { 'Content-Type': 'application/json' };
const request = (path, options = {}) => fetch(new URL(path, base), options);

assert.equal((await request('/api/workspace')).status, 401);
assert.equal(
  (
    await request('/api/auth/sign-in/email', {
      method: 'POST',
      headers: json,
      body: '{}',
    })
  ).status,
  404,
);
assert.equal(
  (await request('/api/demo', { method: 'POST', headers: json, body: '{}' }))
    .status,
  404,
);
assert.equal(
  (await request('/api/logout', { method: 'POST', headers: json, body: '{}' }))
    .status,
  404,
);
assert.equal((await request('/api/me')).status, 401);
assert.equal(
  (await request('/api/me', { headers: { Cookie: 'thread_demo=old-token' } }))
    .status,
  401,
);
assert.equal(
  (
    await request('/api/workspace', {
      headers: { Cookie: 'thread_demo=old-token' },
    })
  ).status,
  401,
);
assert.equal(
  (
    await request('/api/workspace', {
      method: 'PUT',
      headers: json,
      body: '{}',
    })
  ).status,
  401,
);
assert.equal(
  (
    await request('/api/preferences', {
      method: 'PATCH',
      headers: json,
      body: '{}',
    })
  ).status,
  401,
);
console.log('Thread API: Google-only sign-in and demo removal passed.');
