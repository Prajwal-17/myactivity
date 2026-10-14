import { expect, test } from 'vitest';
import { saveProject } from '../src/features/projects/project-actions';
test('saving a project draft after reorder or retry preserves its rank without duplicating it', () => {
  const project = {
    id: 'project',
    name: 'Project',
    color: 'blue' as const,
    position: 20,
  };
  const next = saveProject(
    { projects: [project], tasks: [] },
    { ...project, name: 'Edited', position: 0 },
  );
  expect(next.projects).toEqual([{ ...project, name: 'Edited' }]);
});
