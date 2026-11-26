// Protocol, room fan-out core and reconnect backoff (plans/07 §5). The DO
// itself needs workerd; these cover its extracted pure parts.
import assert from 'node:assert/strict';
import { describe, test } from 'vitest';
import {
  createReconnectBackoff,
  createWorkspaceRoomState,
  decodeRealtimeClientMessage,
  decodeRealtimeServerMessage,
  encodeRealtimeMessage,
} from '../src/lib/realtime-protocol';

describe('realtime protocol messages', () => {
  test('encodes server messages as compact JSON', () => {
    assert.equal(
      encodeRealtimeMessage({ type: 'changed', rev: 7 }),
      '{"type":"changed","rev":7}',
    );
    assert.equal(
      encodeRealtimeMessage({ type: 'ready', rev: 0 }),
      '{"type":"ready","rev":0}',
    );
    assert.equal(encodeRealtimeMessage({ type: 'pong' }), '{"type":"pong"}');
  });

  test('accepts the documented client messages', () => {
    assert.deepEqual(decodeRealtimeClientMessage('{"type":"ping"}'), {
      type: 'ping',
    });
    assert.deepEqual(decodeRealtimeClientMessage('{"type":"hello","rev":3}'), {
      type: 'hello',
      rev: 3,
    });
    // rev is optional and informational only.
    assert.deepEqual(decodeRealtimeClientMessage('{"type":"hello"}'), {
      type: 'hello',
    });
  });

  test('accepts the documented server messages', () => {
    assert.deepEqual(decodeRealtimeServerMessage('{"type":"ready","rev":0}'), {
      type: 'ready',
      rev: 0,
    });
    assert.deepEqual(
      decodeRealtimeServerMessage('{"type":"changed","rev":12}'),
      { type: 'changed', rev: 12 },
    );
    assert.deepEqual(decodeRealtimeServerMessage('{"type":"pong"}'), {
      type: 'pong',
    });
  });

  test('rejects malformed frames instead of throwing', () => {
    for (const data of [
      null,
      undefined,
      42,
      'not json',
      '{"type":"changed"}', // server messages need a revision
      '{"type":"changed","rev":-1}',
      '{"type":"changed","rev":"1"}',
      '{"type":"unknown"}',
      '["changed"]',
      '""',
    ]) {
      assert.equal(decodeRealtimeClientMessage(data), null);
      assert.equal(decodeRealtimeServerMessage(data), null);
    }
    // A hello with a malformed rev stays informational; the rev is dropped.
    assert.deepEqual(
      decodeRealtimeClientMessage('{"type":"hello","rev":"1"}'),
      { type: 'hello' },
    );
  });
});

describe('workspace room fan-out state', () => {
  test('ready announces the current revision without bumping it', () => {
    const room = createWorkspaceRoomState();
    assert.equal(room.revision, 0);
    assert.deepEqual(room.ready(), { type: 'ready', rev: 0 });
    assert.deepEqual(room.ready(), { type: 'ready', rev: 0 });
    assert.equal(room.revision, 0);
  });

  test('each broadcast bumps the monotonic revision', () => {
    const room = createWorkspaceRoomState();
    assert.deepEqual(room.changed(), { type: 'changed', rev: 1 });
    assert.deepEqual(room.changed(), { type: 'changed', rev: 2 });
    // A socket connecting later resumes at the current counter, never behind.
    assert.deepEqual(room.ready(), { type: 'ready', rev: 2 });
    assert.deepEqual(room.changed(), { type: 'changed', rev: 3 });
  });
});

describe('reconnect backoff', () => {
  test('doubles from the base up to the cap', () => {
    const backoff = createReconnectBackoff({ jitter: () => 0.5 });
    assert.deepEqual(
      [backoff.next(), backoff.next(), backoff.next(), backoff.next()],
      [1000, 2000, 4000, 8000],
    );
  });

  test('caps at 30 seconds', () => {
    const backoff = createReconnectBackoff({ jitter: () => 0.5 });
    for (let attempt = 0; attempt < 10; attempt++) backoff.next();
    assert.equal(backoff.next(), 30_000);
  });

  test('jitter stays within 85–115% of the exponential delay', () => {
    const backoff = createReconnectBackoff({ jitter: () => 0 });
    assert.equal(backoff.next(), 850);
    const high = createReconnectBackoff({ jitter: () => 1 });
    assert.equal(high.next(), 1150);
  });

  test('reset restarts the sequence after a healthy connection', () => {
    const backoff = createReconnectBackoff({ jitter: () => 0.5 });
    backoff.next();
    backoff.next();
    backoff.reset();
    assert.equal(backoff.next(), 1000);
  });
});
