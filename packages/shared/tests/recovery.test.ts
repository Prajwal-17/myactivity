import { expect, test, vi } from 'vitest';
import { persistWorkspaceChange } from '../src/api/persistence';
import type { Project } from '@myactivity/shared/domain';

const project: Project = {
  id: 'project',
  name: 'Project',
  color: 'blue',
  archived: false,
  position: 0,
};
test.each([project, { ...project, description: 'Plan the next release' }])(
  'a committed creation with a lost response is reconciled through an owner-authorized read',
  async (draft) => {
    const saved = vi.fn();
    const send = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Connection lost'))
      .mockResolvedValueOnce({ project: draft });
    await persistWorkspaceChange(
      { tasks: [], projects: [{ id: draft.id, after: draft }] },
      saved,
      send,
    );
    expect(send.mock.calls[1]).toEqual([
      '/projects/project',
      { method: 'GET' },
    ]);
    expect(saved).toHaveBeenCalledOnce();
  },
);
test('a conflicting or unauthorized row is never treated as a successful creation', async () => {
  const failure = new TypeError('Connection lost');
  const saved = vi.fn();
  const send = vi
    .fn()
    .mockRejectedValueOnce(failure)
    .mockResolvedValueOnce({
      project: { ...project, name: 'Someone else’s update' },
    });
  await expect(
    persistWorkspaceChange(
      { tasks: [], projects: [{ id: project.id, after: project }] },
      saved,
      send,
    ),
  ).rejects.toBe(failure);
  expect(saved).not.toHaveBeenCalled();
  const forbidden = Object.assign(new Error('Forbidden'), { status: 403 });
  const denied = vi.fn().mockRejectedValue(forbidden);
  await expect(
    persistWorkspaceChange(
      { tasks: [], projects: [{ id: project.id, after: project }] },
      saved,
      denied,
    ),
  ).rejects.toBe(forbidden);
  expect(denied).toHaveBeenCalledOnce();
});
