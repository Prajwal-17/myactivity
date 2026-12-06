import { FlatList, View } from 'react-native';
import type { TrashDestination } from '@myactivity/shared/domain';
import { WorkspaceScreen } from '@/components/WorkspaceScreen';
import { Button } from '@/components/ui/button';
import { InlineError } from '@/components/ui/feedback';
import { SelectField } from '@/components/ui/select-field';
import { Text } from '@/components/ui/text';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useWorkspaceInsets } from '@/navigation/use-workspace-insets';
import { useConfirm } from '@/providers/ConfirmDialogProvider';
import { useTrash, type TrashItem } from './use-trash';

export function TrashScreen() {
  const trash = useTrash();
  const workspace = useWorkspace();
  const confirm = useConfirm();
  const { bottomInset } = useWorkspaceInsets();
  const options = [
    { value: 'inbox', label: 'Inbox' },
    { value: 'today', label: 'Today' },
    { value: 'upcoming', label: 'Upcoming (tomorrow)' },
    { value: 'anytime', label: 'Anytime' },
    { value: 'someday', label: 'Someday' },
    ...workspace.projects
      .filter((project) => !project.archived)
      .map((project) => ({
        value: `project:${project.id}`,
        label: project.name,
      })),
  ];
  const change = (action: Parameters<typeof trash.change>[0]) => {
    void trash.change(action).catch(() => {});
  };
  const purge = (item: TrashItem) =>
    confirm({
      title: 'Delete permanently?',
      message: `“${item.task.title}” and its subtasks will be permanently deleted. This cannot be undone.`,
      confirmLabel: 'Delete',
      icon: 'delete',
      onConfirm: () =>
        change({ kind: 'purge', id: item.task.id, deletedAt: item.deletedAt }),
    });
  return (
    <WorkspaceScreen
      title="Trash"
      capture={false}
      actions={
        trash.items.length ? (
          <Button
            variant="ghost"
            disabled={!trash.canChange}
            onPress={() =>
              confirm({
                title: 'Empty Trash?',
                message:
                  'All items in Trash will be permanently deleted. This cannot be undone.',
                confirmLabel: 'Empty Trash',
                icon: 'delete',
                onConfirm: () => change({ kind: 'empty' }),
              })
            }
          >
            <Text>Empty</Text>
          </Button>
        ) : undefined
      }
    >
      <View className="px-5">
        {trash.unavailable && (
          <InlineError
            message="Could not load Trash. Connect and try again."
            retry={trash.retry}
          />
        )}
        {trash.stale && (
          <InlineError
            message="Showing previously loaded Trash. Reconnect and refresh before making changes."
            retry={workspace.online ? trash.retry : undefined}
          />
        )}
        {trash.waitingForSync && (
          <Text className="py-3 text-sm text-muted-foreground">
            Waiting for changes to sync before changing Trash.
          </Text>
        )}
        {trash.error && (
          <InlineError message={trash.error} retry={trash.retry} />
        )}
      </View>
      <FlatList
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        data={trash.items}
        keyExtractor={(item) => item.task.id}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: bottomInset + 28,
        }}
        refreshing={trash.loading}
        onRefresh={trash.retry}
        renderItem={({ item }) => (
          <View className="gap-2 border-b border-border py-4">
            <Text className="text-base font-medium">{item.task.title}</Text>
            <Text className="text-xs text-muted-foreground">
              {[
                workspace.projects.find(
                  (project) => project.id === item.task.projectId,
                )?.name,
                item.task.subtasks.length
                  ? `${item.task.subtasks.length} subtasks`
                  : '',
                item.hasAttachments ? 'Attachments' : '',
              ]
                .filter(Boolean)
                .join(' · ') || 'Deleted task'}
            </Text>
            {item.task.subtasks.map((child) => (
              <Text
                key={child.id}
                className="pl-4 text-sm text-muted-foreground"
              >
                {child.title}
              </Text>
            ))}
            <View className="flex-row flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={!trash.canChange}
                onPress={() =>
                  change({
                    kind: 'restore',
                    id: item.task.id,
                    deletedAt: item.deletedAt,
                    target: { destination: 'original' },
                  })
                }
              >
                <Text>Restore</Text>
              </Button>
              <SelectField
                label={`Move ${item.task.title} to`}
                value=""
                options={[{ value: '', label: 'Move to…' }, ...options]}
                disabled={!trash.canChange}
                onChange={(value) => {
                  if (!value) return;
                  const target: TrashDestination = value.startsWith('project:')
                    ? { destination: 'project', projectId: value.slice(8) }
                    : {
                        destination: value as
                          | 'inbox'
                          | 'today'
                          | 'upcoming'
                          | 'anytime'
                          | 'someday',
                      };
                  change({
                    kind: 'restore',
                    id: item.task.id,
                    deletedAt: item.deletedAt,
                    target,
                  });
                }}
              />
              <Button
                variant="ghost"
                size="sm"
                disabled={!trash.canChange}
                accessibilityLabel={`Delete ${item.task.title} permanently`}
                onPress={() => purge(item)}
              >
                <Text className="text-destructive-foreground">Delete</Text>
              </Button>
            </View>
          </View>
        )}
        ListEmptyComponent={
          !trash.loading && !trash.unavailable ? (
            <View className="gap-2 py-10">
              <Text className="font-medium">Trash is empty</Text>
              <Text className="text-muted-foreground">
                Deleted tasks will appear here.
              </Text>
            </View>
          ) : undefined
        }
      />
    </WorkspaceScreen>
  );
}
