import { useRef } from 'react';
import { useLocalSearchParams } from 'expo-router';
import type { Project } from '@myactivity/shared/domain';
import { Status } from '@/components/ui/feedback';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { ProjectEditor } from './editor/ProjectEditor';
import { useWorkspaceBack } from '@/navigation/use-workspace-back';
import { Stack } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { HeaderIconButton } from '@/components/ui/HeaderIconButton';

export function ProjectEditorScreen() {
  const goBack = useWorkspaceBack();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const workspace = useWorkspace();
  // Keep the mounted editor alive while an optimistic delete removes its
  // project from the workspace, so success can finish the guarded exit.
  const cached = useRef<{ id: string; project: Project } | null>(null);
  const current = workspace.projects.find((project) => project.id === id);
  if (current && cached.current?.id !== id)
    cached.current = { id: current.id, project: current };
  const header = (
    <Stack.Screen
      options={{
        headerLeft: () => (
          <HeaderIconButton
            icon={ChevronLeft}
            label="Go back"
            onPress={goBack}
          />
        ),
      }}
    />
  );
  if (!workspace.ready)
    return (
      <>
        {header}
        <Status title="Loading project" busy />
      </>
    );
  const existing =
    cached.current && cached.current.id === id
      ? cached.current.project
      : undefined;
  if (id && !existing)
    return (
      <>
        {header}
        <Status
          title="Project unavailable"
          message="Return to Projects and refresh your workspace."
        />
      </>
    );
  return (
    <>
      {header}
      <ProjectEditor key={id ?? 'new'} existing={existing} />
    </>
  );
}
