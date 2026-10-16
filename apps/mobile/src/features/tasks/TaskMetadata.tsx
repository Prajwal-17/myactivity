import { View } from 'react-native';
import { Paperclip } from 'lucide-react-native';
import type { Task } from '@myactivity/shared/domain';
import {
  compactCompletionTime,
  formatTime,
  taskDateLabel,
} from '@myactivity/shared/domain/dates';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/providers/ThemeProvider';
import { useWorkspace } from '@/features/workspace/workspace-context';

export function TaskMetadata({
  task,
  hideProject,
  hideDate,
}: {
  task: Task;
  hideProject: boolean;
  hideDate: boolean;
}) {
  const workspace = useWorkspace();
  const { colors } = useTheme();
  const project = workspace.projects.find(
    (project) => project.id === task.projectId,
  );
  return (
    <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
      {task.done && task.completedAt && (
        <Text
          className="text-xs text-muted-foreground"
          accessibilityLabel={`Completed ${compactCompletionTime(task.completedAt)}`}
        >
          {compactCompletionTime(task.completedAt)}
        </Text>
      )}
      {!hideProject && project && (
        <Text
          className="text-xs"
          style={{ color: colors[`project-${project.color}`] }}
        >
          # {project.name}
        </Text>
      )}
      {task.date && !hideDate && (
        <Text className="text-xs text-muted-foreground">
          {taskDateLabel(task.date)}
          {task.time ? ' · ' + formatTime(task.time) : ''}
        </Text>
      )}
      {hideDate && task.time && (
        <Text className="text-xs text-muted-foreground">
          {formatTime(task.time)}
        </Text>
      )}
      {!!task.notes && (
        <Text className="text-xs text-muted-foreground">Notes</Text>
      )}
      {workspace.hasAttachments[task.id] && (
        <Paperclip
          size={12}
          color={colors['muted-foreground']}
          accessibilityLabel="Has attachments"
        />
      )}
    </View>
  );
}
