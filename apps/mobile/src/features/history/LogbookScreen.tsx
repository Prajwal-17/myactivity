import { useState } from 'react';
import { SectionList, View } from 'react-native';
import { taskDateLabel } from '@myactivity/shared/domain/dates';
import { WorkspaceScreen } from '@/components/WorkspaceScreen';
import { Text } from '@/components/ui/text';
import { TaskRow } from '@/features/tasks/TaskRow';
import { UndoFeedback } from '@/features/tasks/UndoFeedback';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useWorkspaceInsets } from '@/navigation/use-workspace-insets';
import { logbookSections } from './logbook-sections';

export function LogbookScreen() {
  const workspace = useWorkspace();
  const { bottomInset } = useWorkspaceInsets();
  const [undo, setUndo] = useState<(() => void) | null>(null);
  const sections = logbookSections(workspace.tasks);
  return (
    <WorkspaceScreen
      title="Logbook"
      capture={false}
      feedback={
        undo && (
          <UndoFeedback
            onUndo={() => {
              undo();
              setUndo(null);
            }}
          />
        )
      }
    >
      <SectionList
        sections={sections}
        keyExtractor={(task) => task.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{
          paddingHorizontal: 12,
          paddingBottom: bottomInset + 72,
        }}
        refreshing={workspace.loading}
        onRefresh={() => void workspace.refresh()}
        renderSectionHeader={({ section }) => (
          <Text role="heading" className="px-3 pb-1 pt-5 font-medium text-sm">
            {section.date ? taskDateLabel(section.date) : 'Completed'}
          </Text>
        )}
        renderItem={({ item }) => (
          <TaskRow
            task={item}
            hideProject={false}
            hideDate={false}
            hideCompleted={false}
            history
            onUndo={(action) => setUndo(() => action)}
          />
        )}
        ListEmptyComponent={
          <View className="gap-2 px-4 py-10">
            <Text className="font-medium">No completed tasks</Text>
            <Text className="text-muted-foreground">
              Completed tasks will appear here.
            </Text>
          </View>
        }
      />
    </WorkspaceScreen>
  );
}
