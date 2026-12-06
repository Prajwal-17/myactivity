import { useRef, useState, type ComponentRef } from 'react';
import {
  FlatList,
  Keyboard,
  Platform,
  View,
  type TextInput,
} from 'react-native';
import { Folder, ListBullets } from '@/components/ui/filled-icons';
import { PickerDialog, PickerRow } from '@/components/ui/PickerDialog';
import { SearchField } from '@/components/ui/SearchField';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { destinations } from '@/features/lists/list-destinations';
import { useTheme } from '@/providers/ThemeProvider';
import type { Project, Task } from '@myactivity/shared/domain';
import {
  undatedTaskList,
  type UndatedTaskList,
} from '@myactivity/shared/domain/task-lists';

export type TaskDestination =
  | { list: UndatedTaskList }
  | { projectId: string; headingId: string | null };

export function taskDestination(
  task: Pick<Task, 'projectId' | 'headingId' | 'undatedList'>,
): TaskDestination {
  return task.projectId
    ? { projectId: task.projectId, headingId: task.headingId ?? null }
    : { list: undatedTaskList(task) ?? 'inbox' };
}

export function destinationKey(destination: TaskDestination) {
  return 'list' in destination
    ? destination.list
    : JSON.stringify([destination.projectId, destination.headingId]);
}

export function taskDestinationLabel(
  destination: TaskDestination,
  projects: Project[],
) {
  if ('list' in destination) return destinations[destination.list].title;
  const project = projects.find(({ id }) => id === destination.projectId);
  if (!project) return 'Project';
  const heading = project.headings?.find(
    ({ id }) => id === destination.headingId,
  );
  return heading ? `${project.name} · ${heading.name}` : project.name;
}

const lists = ['inbox', 'anytime', 'someday'] as const;
type Option = {
  destination: TaskDestination;
  label: string;
  detail?: string;
  icon: typeof Folder;
  color: keyof ReturnType<typeof useTheme>['colors'];
};

export function TaskDestinationPicker({
  projects,
  selected,
  onSelect,
  onClose,
}: {
  projects: Project[];
  selected?: TaskDestination;
  onSelect: (destination: TaskDestination) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const searchInput = useRef<ComponentRef<typeof TextInput>>(null);
  const [search, setSearch] = useState('');
  const [browsing, setBrowsing] = useState(false);
  const query = search.trim().toLocaleLowerCase();
  const terms = query.split(/\s+/);
  const selectedKey = selected && destinationKey(selected);
  const activeProject =
    selected && 'projectId' in selected ? selected.projectId : null;
  const options: Option[] = [
    ...lists.map((list) => ({
      destination: { list },
      label: destinations[list].title,
      icon: destinations[list].icon,
      color: destinations[list].color,
    })),
    ...projects
      .filter((project) => !project.archived || project.id === activeProject)
      .flatMap((project): Option[] => [
        {
          destination: { projectId: project.id, headingId: null },
          label: project.name,
          icon: Folder,
          color: 'project-blue',
        },
        ...(project.headings ?? []).map(
          (heading): Option => ({
            destination: { projectId: project.id, headingId: heading.id },
            label: heading.name,
            detail: project.name,
            icon: ListBullets,
            color: 'project-blue',
          }),
        ),
      ]),
  ];
  const results = query
    ? options.filter(({ label, detail }) => {
        const name = [detail, label]
          .filter(Boolean)
          .join(' ')
          .toLocaleLowerCase();
        return terms.every((word) => name.includes(word));
      })
    : browsing
      ? options
      : [];

  function choose(destination: TaskDestination) {
    Keyboard.dismiss();
    onClose();
    onSelect(destination);
  }

  return (
    <PickerDialog
      label="Move"
      onClose={onClose}
      onShow={() => {
        // Android reports onShow while the new dialog window is taking input focus.
        if (Platform.OS === 'android')
          setTimeout(() => searchInput.current?.focus(), 220);
        else searchInput.current?.focus();
      }}
      header={
        <View className="min-w-0 flex-1">
          <SearchField
            inputRef={searchInput}
            inset
            label="Search destinations"
            placeholder="Find a list or project"
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={() => {
              if (results.length === 1) choose(results[0].destination);
            }}
          />
        </View>
      }
    >
      <FlatList
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        data={results}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        keyExtractor={({ destination }) => destinationKey(destination)}
        style={{ flexGrow: 0, flexShrink: 1 }}
        contentContainerStyle={{ paddingHorizontal: 8, paddingBottom: 8 }}
        renderItem={({ item }) => (
          <PickerRow
            label={item.label}
            detail={item.detail}
            icon={<item.icon size={21} color={colors[item.color]} />}
            selected={destinationKey(item.destination) === selectedKey}
            onPress={() => choose(item.destination)}
          />
        )}
        ListEmptyComponent={
          <View className="min-h-36 items-center justify-center px-6 py-4">
            {query ? (
              <Text
                className="text-center text-sm text-muted-foreground"
                accessibilityLiveRegion="polite"
              >
                No matching destinations.
              </Text>
            ) : (
              <>
                <Text className="text-center text-sm text-muted-foreground">
                  Search for a list, project, or heading.
                </Text>
                <Button
                  variant="ghost"
                  onPress={() => {
                    Keyboard.dismiss();
                    setBrowsing(true);
                  }}
                >
                  <Text className="font-semibold">Browse destinations</Text>
                </Button>
              </>
            )}
          </View>
        }
      />
    </PickerDialog>
  );
}
