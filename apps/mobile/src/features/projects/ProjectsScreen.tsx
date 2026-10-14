import { useState } from 'react';
import { FlatList, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight, Plus } from 'lucide-react-native';
import { WorkspaceScreen } from '@/components/WorkspaceScreen';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { useWorkspace } from '@/providers/WorkspaceProvider';
import { useTheme } from '@/providers/ThemeProvider';

export function ProjectsScreen() {
  const workspace = useWorkspace();
  const { colors } = useTheme();
  const router = useRouter();
  const [archived, setArchived] = useState(false);
  return (
    <WorkspaceScreen
      title="Projects"
      capture={false}
      actions={
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Button
            variant="ghost"
            onPress={() => setArchived(!archived)}
            accessibilityState={{ selected: archived }}
          >
            <Text>{archived ? 'Show active' : 'Show archived'}</Text>
          </Button>
          <Button
            variant="secondary"
            disabled={!workspace.online}
            onPress={() => router.push('/project/edit')}
          >
            <Plus size={18} color={colors.foreground} />
            <Text>New project</Text>
          </Button>
        </View>
      }
    >
      <FlatList
        data={workspace.projects.filter(
          (project) => !!project.archived === archived,
        )}
        keyExtractor={(project) => project.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
        refreshing={workspace.loading}
        onRefresh={() => void workspace.refresh()}
        renderItem={({ item }) => (
          <Button
            variant="ghost"
            className="min-h-16 flex-row justify-between gap-3 px-3"
            onPress={() =>
              router.push({
                pathname: '/project/[id]',
                params: { id: item.id },
              })
            }
          >
            <Text
              className="min-w-0 flex-1"
              style={{ color: colors[`project-${item.color}`] }}
            >
              # {item.name}
            </Text>
            <ChevronRight size={19} color={colors['muted-foreground']} />
          </Button>
        )}
        ListEmptyComponent={
          <View className="gap-2 px-4 py-10">
            <Text className="font-medium text-lg">
              {archived ? 'No archived projects.' : 'Make space for a project.'}
            </Text>
            <Text className="text-muted-foreground">
              {archived
                ? 'Archived projects stay available here.'
                : 'Group related tasks and keep their context together.'}
            </Text>
          </View>
        }
      />
    </WorkspaceScreen>
  );
}
