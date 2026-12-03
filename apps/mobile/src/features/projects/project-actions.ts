import type { Project, Workspace } from '@myactivity/shared/domain';
export function saveProject(previous: Workspace, project: Project): Workspace {
  const exists = previous.projects.some((row) => row.id === project.id);
  return {
    ...previous,
    projects: exists
      ? previous.projects.map((row) =>
          row.id === project.id
            ? {
                ...project,
                description: row.description,
                position: row.position,
              }
            : row,
        )
      : [...previous.projects, project],
  };
}
