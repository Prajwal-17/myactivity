import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'vitest';
import {
  clearJournalDraft,
  journalDraft,
  journalSnapshot,
  queueJournalSave,
  setJournalDraft,
  setJournalOwner,
  waitJournalSaves,
} from '../src/features/journal/journal-session';

beforeEach(() => {
  setJournalOwner(null);
  setJournalOwner('alice');
});
describe('journal writing isolation and save ordering', () => {
  it('serializes related writes while letting an unrelated record save', async () => {
    let release!: () => void;
    const calls: string[] = [];
    const first = queueJournalSave('alice', 'week', {}, async () => {
      calls.push('first');
      await new Promise<void>((resolve) => {
        release = resolve;
      });
    });
    const second = queueJournalSave(
      'alice',
      'week',
      { second: true },
      async () => {
        calls.push('second');
      },
    );
    const other = queueJournalSave('alice', 'record', {}, async () => {
      calls.push('other');
    });
    await other;
    assert.deepEqual(calls, ['first', 'other']);
    assert.equal(journalSnapshot().pending, 2);
    release();
    await Promise.all([first, second]);
    await waitJournalSaves();
    assert.deepEqual(calls, ['first', 'other', 'second']);
    assert.equal(journalSnapshot().pending, 0);
  });
  it('reuses an operation ID after failure and keeps drafts until explicitly cleared', async () => {
    let firstId = '';
    setJournalDraft('alice:draft', { text: 'Keep my writing' }, true);
    await assert.rejects(
      queueJournalSave('alice', 'record', { title: 'Work' }, async (id) => {
        firstId = id;
        throw new Error('Lost response');
      }),
      /Lost response/,
    );
    await queueJournalSave('alice', 'record', { title: 'Work' }, async (id) => {
      assert.equal(id, firstId);
    });
    assert.deepEqual(journalDraft('alice:draft', {}), {
      text: 'Keep my writing',
    });
    assert.equal(journalSnapshot().dirty, 1);
    clearJournalDraft('alice:draft');
    assert.equal(journalSnapshot().dirty, 0);
  });
  it('clears account caches/drafts and rejects a queued old-owner save after an account switch', async () => {
    let release!: () => void;
    setJournalDraft('alice:draft', { text: 'Alice' }, true);
    const first = queueJournalSave('alice', 'week', {}, async () => {
      await new Promise<void>((resolve) => {
        release = resolve;
      });
    });
    const second = queueJournalSave(
      'alice',
      'week',
      { second: true },
      async () => {
        throw new Error('Must not run');
      },
    );
    // Attach rejection observers before switching the account.
    const outcomes = Promise.allSettled([first, second]);
    while (!release) await Promise.resolve();
    setJournalOwner('bob');
    release();
    const result = await outcomes;
    assert.ok(result.every((row) => row.status === 'rejected'));
    assert.equal(journalSnapshot().pending, 0);
    assert.equal(journalSnapshot().dirty, 0);
    assert.deepEqual(journalDraft('alice:draft', {}), {});
    await assert.rejects(
      queueJournalSave('alice', 'record', {}, async () => {}),
      /account changed/,
    );
  });
});
