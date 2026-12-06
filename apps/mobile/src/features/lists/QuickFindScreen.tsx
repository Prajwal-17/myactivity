import { useState } from 'react';
import { SectionList, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import type { SymbolProps } from '@/components/ui/filled-icons';
import { WorkspaceScreen } from '@/components/WorkspaceScreen';
import { SearchField } from '@/components/ui/SearchField';
import { Text } from '@/components/ui/text';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useWorkspaceInsets } from '@/navigation/use-workspace-insets';
import { DestinationRow } from './DestinationRow';
import {
  destinations,
  projectDestination,
  type DestinationColor,
} from './list-destinations';
import { useRecentDestinations } from './recent-destinations';
import { ProjectRow, useProjectCounts } from '@/features/projects/ProjectRow';

type Result = {
  id: string;
  title: string;
  href: Href;
} & (
  | {
      kind: 'list';
      icon: React.ComponentType<SymbolProps>;
      color: DestinationColor;
    }
  | { kind: 'project'; projectId: string; archived: boolean }
);

export function QuickFindScreen() {
  const router = useRouter();
  const workspace = useWorkspace();
  const counts = useProjectCounts();
  const { bottomInset } = useWorkspaceInsets();
  const recent = useRecentDestinations();
  const [query, setQuery] = useState('');
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const matches = (title: string) =>
    words.every((word) => title.toLocaleLowerCase().includes(word));

  const lists: Result[] = Object.entries(destinations).map(([id, list]) => ({
    id,
    kind: 'list',
    ...list,
  }));
  const projects: Result[] = workspace.projects
    .filter((project) => !project.archived || words.length)
    .map((project) => ({
      kind: 'project',
      id: 'project:' + project.id,
      title: project.name,
      projectId: project.id,
      href: projectDestination(project.id),
      archived: !!project.archived,
    }));
  const results = new Map(
    [...lists, ...projects].map((item) => [item.id, item]),
  );
  const recentItems = words.length
    ? []
    : recent.flatMap((id) => {
        const item = results.get(id);
        return item ? [item] : [];
      });
  const recentIds = new Set(recentItems.map(({ id }) => id));
  const sections = [
    { title: 'Recent', data: recentItems },
    {
      title: 'Lists',
      data: lists.filter(
        (item) => !recentIds.has(item.id) && matches(item.title),
      ),
    },
    {
      title: 'Projects',
      data: projects.filter(
        (item) =>
          !recentIds.has(item.id) &&
          matches(
            item.kind === 'project' && item.archived
              ? item.title + ' Archived'
              : item.title,
          ),
      ),
    },
  ].filter(({ data }) => data.length);
  const open = (item: Result) => router.replace(item.href);

  return (
    <WorkspaceScreen title="Quick Find" capture={false}>
      <View className="px-4 pb-1">
        <SearchField
          autoFocus
          value={query}
          onChangeText={setQuery}
          label="Find a list or project"
          onSubmitEditing={() => {
            const first = sections[0]?.data[0];
            if (first) open(first);
          }}
        />
      </View>
      <SectionList
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        sections={sections}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: bottomInset + 20,
        }}
        renderSectionHeader={({ section }) => (
          <Text
            role="heading"
            className="px-2 pt-3 pb-1 text-sm font-semibold text-muted-foreground"
          >
            {section.title}
          </Text>
        )}
        renderItem={({ item }) =>
          item.kind === 'project' ? (
            <ProjectRow
              title={item.title}
              count={counts.get(item.projectId)}
              archived={item.archived}
              onPress={() => open(item)}
            />
          ) : (
            <DestinationRow {...item} onPress={() => open(item)} />
          )
        }
        ListEmptyComponent={
          <Text className="px-3 py-5 text-muted-foreground">
            No matching lists or projects.
          </Text>
        }
      />
    </WorkspaceScreen>
  );
}
