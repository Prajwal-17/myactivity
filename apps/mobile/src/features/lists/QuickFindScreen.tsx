import { useState } from 'react';
import { SectionList, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { Search, type LucideIcon } from 'lucide-react-native';
import { WorkspaceScreen } from '@/components/WorkspaceScreen';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useWorkspaceInsets } from '@/navigation/use-workspace-insets';
import { useTheme } from '@/providers/ThemeProvider';
import { DestinationRow } from './DestinationRow';
import {
  destinations,
  projectDestination,
  type DestinationColor,
} from './list-destinations';
import { useRecentDestinations } from './recent-destinations';
import { ProjectProgressRing } from '@/features/projects/ProjectProgressRing';

type Result = {
  id: string;
  title: string;
  href: Href;
  icon?: LucideIcon;
  color?: DestinationColor;
  fillOpacity?: number;
  projectId?: string;
  detail?: string;
};

export function QuickFindScreen() {
  const router = useRouter();
  const workspace = useWorkspace();
  const { colors } = useTheme();
  const { bottomInset } = useWorkspaceInsets();
  const recent = useRecentDestinations();
  const [query, setQuery] = useState('');
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const matches = (title: string) =>
    words.every((word) => title.toLocaleLowerCase().includes(word));

  const lists: Result[] = Object.entries(destinations).map(([id, list]) => ({
    id,
    ...list,
  }));
  const projects: Result[] = workspace.projects
    .filter((project) => !project.archived || words.length)
    .map((project) => ({
      id: 'project:' + project.id,
      title: project.name,
      projectId: project.id,
      href: projectDestination(project.id),
      detail: project.archived ? 'Archived' : undefined,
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
          matches([item.title, item.detail].join(' ')),
      ),
    },
  ].filter(({ data }) => data.length);
  const open = (item: Result) => router.replace(item.href);

  return (
    <WorkspaceScreen title="Quick Find" capture={false}>
      <View className="flex-row items-center gap-2 px-5 pb-3">
        <Search size={19} color={colors['muted-foreground']} />
        <Input
          className="flex-1"
          autoFocus
          autoCorrect={false}
          autoCapitalize="none"
          value={query}
          onChangeText={setQuery}
          accessibilityLabel="Find a list or project"
          placeholder="Find a list or project"
          returnKeyType="search"
          onSubmitEditing={() => {
            const first = sections[0]?.data[0];
            if (first) open(first);
          }}
        />
      </View>
      <SectionList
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
            className="px-3 pt-4 pb-1 text-sm font-semibold text-muted-foreground"
          >
            {section.title}
          </Text>
        )}
        renderItem={({ item }) => (
          <DestinationRow
            {...item}
            leading={
              item.projectId ? (
                <ProjectProgressRing projectId={item.projectId} />
              ) : undefined
            }
            onPress={() => open(item)}
          />
        )}
        ListEmptyComponent={
          <Text className="px-3 py-5 text-muted-foreground">
            No matching lists or projects.
          </Text>
        }
      />
    </WorkspaceScreen>
  );
}
