import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Archive, ChevronRight, Hash, Plus } from 'lucide-react-native';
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
      title={archived ? 'Archived projects' : 'Projects'}
      capture={false}
      actions={
        <Button
          variant="ghost"
          size="icon"
          disabled={!workspace.online}
          accessibilityLabel="Add project"
          onPress={() => router.push('/project/edit')}
        >
          <Plus size={22} color={colors['primary-text']} />
        </Button>
      }
    >
      <FlatList
        style={{ flex: 1 }}
        data={workspace.projects.filter(
          (project) => !!project.archived === archived,
        )}
        keyExtractor={(project) => project.id}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 28,
        }}
        refreshing={workspace.loading}
        onRefresh={() => void workspace.refresh()}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={'Open project ' + item.name}
            className="min-h-14 flex-row items-center gap-3 rounded-lg px-2 py-3"
            style={({ pressed }) => ({
              backgroundColor: pressed ? colors.accent : 'transparent',
            })}
            onPress={() =>
              router.push({
                pathname: '/project/[id]',
                params: { id: item.id },
              })
            }
          >
            <Hash
              size={18}
              color={colors[('project-' + item.color) as keyof typeof colors]}
              strokeWidth={1.6}
            />
            <Text className="min-w-0 flex-1 text-base">{item.name}</Text>
            <Text className="text-xs text-muted-foreground">
              {workspace.tasks.filter(
                (task) => task.projectId === item.id && !task.done,
              ).length || ''}
            </Text>
            <ChevronRight size={16} color={colors['muted-foreground']} />
          </Pressable>
        )}
        ListEmptyComponent={
          <View className="gap-2 px-2 py-8">
            <Text className="font-medium">
              {archived ? 'No archived projects' : 'Create your first project'}
            </Text>
            <Text className="text-sm text-muted-foreground">
              {archived
                ? 'Projects you archive will appear here.'
                : 'Group related tasks and keep them together.'}
            </Text>
            {!archived && (
              <Button
                className="mt-2 self-start"
                disabled={!workspace.online}
                onPress={() => router.push('/project/edit')}
              >
                <Text>Add project</Text>
              </Button>
            )}
          </View>
        }
        ListFooterComponent={
          <Button
            variant="ghost"
            className="mt-6 justify-start gap-3 border-t border-border px-2"
            onPress={() => setArchived(!archived)}
          >
            <Archive size={17} color={colors['muted-foreground']} />
            <Text className="text-sm text-muted-foreground">
              {archived ? 'Back to active projects' : 'Archived projects'}
            </Text>
          </Button>
        }
      />
    </WorkspaceScreen>
  );
}
