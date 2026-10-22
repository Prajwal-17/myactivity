import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Archive, ChevronRight, Hash, Search, X } from 'lucide-react-native';
import { WorkspaceScreen } from '@/components/WorkspaceScreen';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useTheme } from '@/providers/ThemeProvider';
import { useWorkspaceInsets } from '@/navigation/use-workspace-insets';

export function ProjectsScreen() {
  const workspace = useWorkspace();
  const { colors } = useTheme();
  const { bottomInset } = useWorkspaceInsets();
  const router = useRouter();
  const [archived, setArchived] = useState(false);
  const [search, setSearch] = useState('');
  const projects = workspace.projects.filter(
    (project) =>
      !!project.archived === archived &&
      project.name
        .toLocaleLowerCase()
        .includes(search.trim().toLocaleLowerCase()),
  );
  return (
    <WorkspaceScreen
      title="Projects"
      capture={false}
      actions={
        <Button
          variant="ghost"
          size="sm"
          className="px-3"
          disabled={!workspace.ready}
          accessibilityLabel="Add project"
          onPress={() => router.push('/project/edit')}
        >
          <Text className="text-sm" style={{ color: colors['primary-text'] }}>
            New project
          </Text>
        </Button>
      }
    >
      <View className="gap-3 px-5 pb-2 pt-3">
        <View className="min-h-12 flex-row items-center gap-2 rounded-lg border border-border bg-secondary/40 px-3">
          <Search size={18} color={colors['muted-foreground']} />
          <Input
            value={search}
            onChangeText={setSearch}
            placeholder="Search projects"
            accessibilityLabel="Search projects"
            returnKeyType="search"
            autoCorrect={false}
            className="flex-1 border-0 bg-transparent px-0 text-sm focus-visible:ring-0"
          />
          {!!search && (
            <Button
              size="icon"
              variant="ghost"
              accessibilityLabel="Clear project search"
              onPress={() => setSearch('')}
            >
              <X size={16} color={colors['muted-foreground']} />
            </Button>
          )}
        </View>
        <View
          className="flex-row items-center gap-3"
          accessibilityRole="tablist"
        >
          {[false, true].map((value) => (
            <Button
              key={String(value)}
              size="sm"
              variant={archived === value ? 'secondary' : 'ghost'}
              role="tab"
              accessibilityState={{ selected: archived === value }}
              onPress={() => setArchived(value)}
            >
              {value && (
                <Archive size={15} color={colors['muted-foreground']} />
              )}
              <Text
                className={
                  archived === value
                    ? 'text-sm'
                    : 'text-sm text-muted-foreground'
                }
              >
                {value ? 'Archived' : 'Active'}
              </Text>
            </Button>
          ))}
        </View>
      </View>
      <FlatList
        style={{ flex: 1 }}
        data={projects}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        keyExtractor={(project) => project.id}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: bottomInset + 28,
        }}
        scrollIndicatorInsets={{ bottom: bottomInset }}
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
              {search.trim()
                ? 'No matching projects'
                : archived
                  ? 'No archived projects'
                  : 'Create your first project'}
            </Text>
            <Text className="text-sm text-muted-foreground">
              {search.trim()
                ? 'Try another name or check the other project list.'
                : archived
                  ? 'Projects you archive will appear here.'
                  : 'Group related tasks and keep them together.'}
            </Text>
            {!archived && !search.trim() && (
              <Button
                className="mt-2 self-start"
                disabled={!workspace.ready}
                onPress={() => router.push('/project/edit')}
              >
                <Text>Add project</Text>
              </Button>
            )}
          </View>
        }
      />
    </WorkspaceScreen>
  );
}
