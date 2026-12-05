import { useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { Search, UserCircle } from 'lucide-react-native';
import { WorkspaceScreen } from '@/components/WorkspaceScreen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useWorkspaceInsets } from '@/navigation/use-workspace-insets';
import { useTheme } from '@/providers/ThemeProvider';
import { matchesTaskList } from '@myactivity/shared/domain/task-lists';
import { dayKey } from '@myactivity/shared/domain/dates';
import { DestinationRow } from './DestinationRow';
import {
  destinations,
  localTaskLists,
  projectDestination,
} from './list-destinations';
import { ProjectProgressRing } from '@/features/projects/ProjectProgressRing';

export function ListsScreen() {
  const router = useRouter();
  const workspace = useWorkspace();
  const { colors } = useTheme();
  const { bottomInset } = useWorkspaceInsets();
  const today = dayKey();
  return (
    <WorkspaceScreen
      title="Lists"
      capture={false}
      actions={
        <Button
          variant="ghost"
          size="icon"
          accessibilityLabel="Profile"
          onPress={() => router.push('/profile')}
        >
          <UserCircle size={23} strokeWidth={1.7} color={colors.foreground} />
        </Button>
      }
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 8,
          paddingBottom: bottomInset + 24,
        }}
      >
        <Button
          className="mb-4 justify-start gap-3"
          variant="secondary"
          onPress={() => router.push('/quick-find')}
        >
          <Search size={19} color={colors['muted-foreground']} />
          <Text>Quick Find</Text>
        </Button>
        {localTaskLists.map((view) => {
          const item = destinations[view];
          const count =
            view !== 'all'
              ? workspace.tasks.filter(
                  (task) =>
                    !task.parentId && matchesTaskList(task, view, today, today),
                ).length
              : 0;
          return (
            <DestinationRow
              key={view}
              {...item}
              detail={count ? String(count) : undefined}
              onPress={() => router.push(item.href)}
            />
          );
        })}
        <View className="mt-6">
          <Text
            role="heading"
            className="px-3 pb-1 text-sm font-semibold text-muted-foreground"
          >
            Projects
          </Text>
          {workspace.projects
            .filter((project) => !project.archived)
            .map((project) => (
              <DestinationRow
                key={project.id}
                title={project.name}
                leading={<ProjectProgressRing projectId={project.id} />}
                onPress={() => router.push(projectDestination(project.id))}
              />
            ))}
          <DestinationRow
            {...destinations.projects}
            onPress={() => router.push(destinations.projects.href)}
          />
        </View>
        <View className="mt-6">
          <Text
            role="heading"
            className="px-3 pb-1 text-sm font-semibold text-muted-foreground"
          >
            History
          </Text>
          {(['logbook', 'trash'] as const).map((view) => (
            <DestinationRow
              key={view}
              {...destinations[view]}
              onPress={() => router.push(destinations[view].href)}
            />
          ))}
        </View>
      </ScrollView>
    </WorkspaceScreen>
  );
}
