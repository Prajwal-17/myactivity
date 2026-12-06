import { useState } from 'react';
import { useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { Search } from 'lucide-react-native';
import { Folders } from '@/components/ui/filled-icons';
import { NavigationRow } from '@/components/ui/NavigationRow';
import { WorkspaceScreen } from '@/components/WorkspaceScreen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useWorkspaceInsets } from '@/navigation/use-workspace-insets';
import { workspaceHubTab } from '@/navigation/workspace-tabs';
import { useTheme } from '@/providers/ThemeProvider';
import {
  matchesTaskList,
  type TaskListView,
} from '@myactivity/shared/domain/task-lists';
import { dayKey, shiftDay } from '@myactivity/shared/domain/dates';
import { DestinationRow } from './DestinationRow';
import { destinations, projectDestination } from './list-destinations';
import { ProjectRow, useProjectCounts } from '@/features/projects/ProjectRow';
import { ProfileAvatar } from '@/features/profile/ProfileAvatar';
import { useAuth } from '@/features/auth/auth-context';

export function ListsScreen() {
  const router = useRouter();
  const workspace = useWorkspace();
  const { user } = useAuth();
  const { colors } = useTheme();
  const { bottomInset } = useWorkspaceInsets();
  const today = dayKey();
  const counts = useProjectCounts();
  const [expanded, setExpanded] = useState(true);
  const archivedProjects = new Set(
    workspace.projects
      .filter((project) => project.archived)
      .map((project) => project.id),
  );
  const activeProjects = workspace.projects.filter(
    (project) => !project.archived,
  );
  const countFor = (view: TaskListView) =>
    workspace.tasks.filter(
      (task) =>
        !task.parentId &&
        (!task.projectId || !archivedProjects.has(task.projectId)) &&
        matchesTaskList(
          task,
          view,
          today,
          view === 'upcoming' ? shiftDay(today, 1) : today,
        ),
    ).length;
  return (
    <WorkspaceScreen
      title={workspaceHubTab.title}
      capture={false}
      actions={
        <Button
          variant="ghost"
          size="icon"
          accessibilityLabel="Profile"
          onPress={() => router.push('/profile')}
        >
          <ProfileAvatar email={user?.email} />
        </Button>
      }
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 8,
          paddingBottom: bottomInset + 24,
        }}
      >
        <Button
          className="mb-2 justify-start gap-2 rounded-xl px-3"
          variant="secondary"
          onPress={() => router.push('/quick-find')}
        >
          <Search size={17} color={colors['muted-foreground']} />
          <Text className="text-muted-foreground">Quick Find</Text>
        </Button>
        {(
          [
            'inbox',
            'today',
            'upcoming',
            'anytime',
            'someday',
            'logbook',
            'all',
          ] as const
        ).map((view) => {
          const item = destinations[view];
          const count =
            view === 'logbook' || view === 'all' ? 0 : countFor(view);
          return (
            <DestinationRow
              key={view}
              {...item}
              detail={count ? String(count) : undefined}
              showChevron={false}
              onPress={() => router.push(item.href)}
            />
          );
        })}
        <View className="mt-2 border-t border-border pt-2">
          <NavigationRow
            title="Projects"
            accessibilityLabel="Projects"
            expanded={expanded}
            leading={<Folders size={21} color={colors['project-blue']} />}
            onPress={() => setExpanded(!expanded)}
          />
          {expanded &&
            activeProjects.map((project) => (
              <ProjectRow
                key={project.id}
                title={project.name}
                count={counts.get(project.id)}
                showChevron={false}
                onPress={() => router.push(projectDestination(project.id))}
              />
            ))}
          <DestinationRow
            {...destinations.projects}
            showChevron={false}
            onPress={() => router.push(destinations.projects.href)}
          />
        </View>
        <View className="mt-2 border-t border-border pt-2">
          <DestinationRow
            {...destinations.trash}
            showChevron={false}
            onPress={() => router.push(destinations.trash.href)}
          />
        </View>
      </ScrollView>
    </WorkspaceScreen>
  );
}
