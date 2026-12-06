import { useState } from 'react';
import { SectionList, View } from 'react-native';
import { useRouter } from 'expo-router';
import { WorkspaceScreen } from '@/components/WorkspaceScreen';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { SearchField } from '@/components/ui/SearchField';
import { NavigationRow } from '@/components/ui/NavigationRow';
import { Archive, Folders } from '@/components/ui/filled-icons';
import { NativeMenu } from '@/components/ui/native-menu';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useTheme } from '@/providers/ThemeProvider';
import { useWorkspaceInsets } from '@/navigation/use-workspace-insets';
import { ProjectRow, useProjectCounts } from './ProjectRow';
import { projectDestination } from '@/features/lists/list-destinations';

export function ProjectsScreen() {
  const workspace = useWorkspace();
  const { colors } = useTheme();
  const { bottomInset } = useWorkspaceInsets();
  const router = useRouter();
  const counts = useProjectCounts();
  const [archiveExpanded, setArchiveExpanded] = useState<boolean | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const query = search.trim().toLocaleLowerCase();
  const matches = workspace.projects.filter((project) =>
    project.name.toLocaleLowerCase().includes(query),
  );
  const active = matches.filter((project) => !project.archived);
  const archived = matches.filter((project) => project.archived);
  const expanded = query.length > 0 || (archiveExpanded ?? !active.length);
  const sections = [
    ...(active.length ? [{ key: 'active', data: active }] : []),
    ...(archived.length
      ? [{ key: 'archived', data: expanded ? archived : [] }]
      : []),
  ];
  const addProject = () => router.push('/project/edit');

  return (
    <WorkspaceScreen
      title="Projects"
      titleIcon={<Folders size={18} color={colors['project-blue']} />}
      capture={false}
      resourceName="projects"
      actions={
        <NativeMenu
          rounded
          label="Project options"
          actions={[
            {
              id: 'add',
              title: 'Add project',
              icon: 'add',
              attributes: { disabled: !workspace.ready },
            },
            {
              id: 'search',
              title: searchOpen ? 'Close search' : 'Search projects',
              icon: 'search',
            },
          ]}
          onAction={(id) => {
            if (id === 'add') addProject();
            if (id === 'search') {
              setSearch('');
              setSearchOpen(!searchOpen);
            }
          }}
        />
      }
    >
      {searchOpen && (
        <View className="px-4">
          <SearchField
            autoFocus
            label="Search projects"
            clearLabel="Clear project search"
            value={search}
            onChangeText={setSearch}
          />
        </View>
      )}
      <SectionList
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        style={{ flex: 1 }}
        sections={sections}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        keyExtractor={(project) => project.id}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: bottomInset + 8,
        }}
        scrollIndicatorInsets={{ bottom: bottomInset }}
        refreshing={refreshing}
        onRefresh={async () => {
          setRefreshing(true);
          try {
            await workspace.refresh();
          } finally {
            setRefreshing(false);
          }
        }}
        renderSectionHeader={({ section }) =>
          section.key === 'archived' ? (
            <View
              className={
                active.length ? 'mt-1 border-t border-border pt-1' : undefined
              }
            >
              {query ? (
                <Text
                  role="heading"
                  className="px-2 pt-2 text-sm font-medium text-muted-foreground"
                >
                  Archived
                </Text>
              ) : (
                <NavigationRow
                  title="Archived"
                  leading={
                    <Archive size={19} color={colors['muted-foreground']} />
                  }
                  detail={String(archived.length)}
                  expanded={expanded}
                  onPress={() => setArchiveExpanded(!expanded)}
                />
              )}
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <ProjectRow
            title={item.name}
            count={counts.get(item.id)}
            showChevron={false}
            onPress={() => router.push(projectDestination(item.id))}
          />
        )}
        ListEmptyComponent={
          <View className="items-start gap-1 px-2 py-4">
            <Text className="font-medium">
              {query ? 'No matching projects' : 'Create your first project'}
            </Text>
            {query ? (
              <Text className="text-sm text-muted-foreground">
                Try another project name.
              </Text>
            ) : (
              <Button
                variant="secondary"
                className="mt-2"
                disabled={!workspace.ready}
                onPress={addProject}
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
