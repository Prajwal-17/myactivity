import type { Project } from '@myactivity/shared/domain';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createProjectAutosave } from '../src/components/project-autosave';

const project: Project = {
  id: 'project-one',
  name: 'Home Reset',
  description: 'Kitchen first.',
  color: 'violet',
  position: 3,
};

function fixture(existing?: Project) {
  const workspace = {
    user: { id: 'account-one' },
    mode: 'account',
    projects: existing ? [existing] : [],
    saveProject: vi.fn(async (next: Project) => {
      workspace.projects = [next];
      return true;
    }),
  };
  const onError = vi.fn();
  const onCreated = vi.fn();
  const autosave = createProjectAutosave({
    project: existing,
    accountId: workspace.user.id,
    getWorkspace: () => workspace,
    onError,
    onCreated,
  });
  return { workspace, autosave, onError, onCreated };
}

afterEach(() => vi.useRealTimers());

describe('project autosave', () => {
  it('creates one project after typing pauses and keeps its id for later edits', async () => {
    vi.useFakeTimers();
    const { workspace, autosave, onCreated } = fixture();
    autosave.update('name', 'Home');
    await vi.advanceTimersByTimeAsync(400);
    expect(workspace.saveProject).not.toHaveBeenCalled();
    autosave.update('name', 'Home Reset');
    autosave.update('description', 'Kitchen first.');
    await vi.advanceTimersByTimeAsync(500);
    const first = workspace.projects[0]!;
    expect(first).toMatchObject({ name: 'Home Reset', color: 'blue' });
    expect(onCreated).toHaveBeenCalledExactlyOnceWith(first.id);
    autosave.update('description', 'Then the hallway.');
    await autosave.flush();
    expect(workspace.projects[0]?.id).toBe(first.id);
    expect(workspace.saveProject).toHaveBeenCalledTimes(2);
    expect(onCreated).toHaveBeenCalledTimes(1);
  });

  it('does not create a blank project and retains its description until named', async () => {
    const { workspace, autosave, onError } = fixture();
    autosave.update('description', 'Kitchen first.');
    await autosave.flush();
    expect(workspace.saveProject).not.toHaveBeenCalled();
    expect(onError).toHaveBeenLastCalledWith('Add a project name to save.');
    autosave.update('name', 'Home Reset');
    await autosave.flush();
    expect(workspace.projects[0]?.description).toBe('Kitchen first.');
  });

  it('saves edits made during a write that settles before the next idle window', async () => {
    vi.useFakeTimers();
    const { workspace, autosave } = fixture(project);
    const waiting = Promise.withResolvers<boolean>();
    workspace.saveProject.mockImplementationOnce(async (next) => {
      await waiting.promise;
      workspace.projects = [next];
      return true;
    });
    autosave.update('description', 'Kitchen');
    await vi.advanceTimersByTimeAsync(500);
    autosave.update('description', 'Kitchen first.\nThen the hallway.');
    autosave.update('name', 'Spring Reset');
    waiting.resolve(true);
    await vi.advanceTimersByTimeAsync(1);
    expect(workspace.projects[0]).toMatchObject({
      name: 'Spring Reset',
      description: 'Kitchen first.\nThen the hallway.',
      color: 'violet',
      position: 3,
    });
    expect(workspace.saveProject).toHaveBeenCalledTimes(2);
    expect(autosave.hasPending('description')).toBe(false);
    await vi.advanceTimersByTimeAsync(500);
    expect(workspace.saveProject).toHaveBeenCalledTimes(2);
  });

  it('merges only edited fields with the latest project metadata', async () => {
    const { workspace, autosave } = fixture(project);
    autosave.update('description', 'New notes');
    workspace.projects = [{ ...project, name: 'Remote name', archived: true }];
    await autosave.flush();
    expect(workspace.projects[0]).toMatchObject({
      name: 'Remote name',
      description: 'New notes',
      archived: true,
      color: 'violet',
    });
  });

  it('keeps failed edits for the next save attempt', async () => {
    const { workspace, autosave, onError } = fixture(project);
    workspace.saveProject.mockResolvedValueOnce(false);
    autosave.update('description', 'New notes');
    await autosave.flush();
    expect(autosave.hasPending('description')).toBe(true);
    expect(onError).toHaveBeenLastCalledWith(
      expect.stringContaining('Couldn’t save'),
    );
    autosave.update('name', 'Spring Reset');
    await autosave.flush();
    expect(workspace.projects[0]).toMatchObject({
      name: 'Spring Reset',
      description: 'New notes',
    });
    expect(onError).toHaveBeenLastCalledWith(null);
  });

  it('flushes a new edit even when an earlier empty flush is settling', async () => {
    const { workspace, autosave } = fixture(project);
    void autosave.flush();
    autosave.update('description', 'Last edit before navigation');
    await autosave.flush();
    expect(workspace.projects[0]?.description).toBe(
      'Last edit before navigation',
    );
  });

  it('does not recreate a deleted project or write into another account', async () => {
    const { workspace, autosave } = fixture(project);
    autosave.update('description', 'New notes');
    workspace.projects = [];
    await autosave.flush();
    expect(workspace.saveProject).not.toHaveBeenCalled();
    workspace.projects = [project];
    workspace.user = { id: 'account-two' };
    await autosave.flush();
    expect(workspace.saveProject).not.toHaveBeenCalled();
  });
});
