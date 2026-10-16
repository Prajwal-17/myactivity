import { useRef } from 'react';
import { useLocalSearchParams } from 'expo-router';
import type { Project } from '@myactivity/shared/domain';
import { Status } from '@/components/ui/feedback';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { ProjectEditor } from './editor/ProjectEditor';

export function ProjectEditorScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const workspace = useWorkspace();
  // Keep the mounted editor alive while an optimistic delete removes its
  // project from the workspace, so success can finish the guarded exit.
  const cached = useRef<{ id: string; project: Project } | null>(null);
  const current = workspace.projects.find((project) => project.id === id);
  if (current && cached.current?.id !== id)
    cached.current = { id: current.id, project: current };
  if (!workspace.ready) return <Status title="Loading project" busy />;
  const existing =
    cached.current && cached.current.id === id
      ? cached.current.project
      : undefined;
  if (id && !existing)
    return (
      <Status
        title="Project unavailable"
        message="Return to Projects and refresh your workspace."
      />
    );
  return <ProjectEditor key={id ?? 'new'} existing={existing} />;
}
