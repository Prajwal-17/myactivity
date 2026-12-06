import { View } from 'react-native';
import { FileText, Flag, Paperclip, Star } from 'lucide-react-native';
import type { Task } from '@myactivity/shared/domain';
import {
  compactCompletionTime,
  dayKey,
  formatTime,
  overdueLabel,
  taskDateLabel,
} from '@myactivity/shared/domain/dates';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/providers/ThemeProvider';
import { useWorkspace } from '@/features/workspace/workspace-context';

export function TaskMetadata({
  task,
  hideProject,
  hideDate,
  showTime = false,
}: {
  task: Task;
  hideProject: boolean;
  hideDate: boolean;
  showTime?: boolean;
}) {
  const workspace = useWorkspace();
  const { colors } = useTheme();
  const project = workspace.projects.find(
    (project) => project.id === task.projectId,
  );
  const today = dayKey();
  const overdue = !!task.date && !task.done && task.date < today;
  const showToday = !!task.projectId && task.date === today && !task.done;
  return (
    <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
      {showTime && task.time && (
        <Text className="text-xs text-muted-foreground">
          {formatTime(task.time)}
        </Text>
      )}
      {task.done && task.completedAt && (
        <Text
          className="text-xs text-muted-foreground"
          accessibilityLabel={`Completed ${compactCompletionTime(task.completedAt)}`}
        >
          {compactCompletionTime(task.completedAt)}
        </Text>
      )}
      {!hideProject && project && (
        <Text className="max-w-full text-xs text-muted-foreground">
          {project.name}
        </Text>
      )}
      {showToday && (
        <Star
          size={12}
          color={colors['list-today']}
          fill={colors['list-today']}
          accessibilityLabel="Scheduled for today"
        />
      )}
      {task.date && !showToday && (!hideDate || overdue) && (
        <View className="max-w-full flex-row items-center gap-1">
          {overdue && (
            <Flag
              size={12}
              color={colors['destructive-foreground']}
              fill={colors['destructive-foreground']}
            />
          )}
          <Text
            className="shrink text-xs"
            style={{
              color: overdue
                ? colors['destructive-foreground']
                : colors['muted-foreground'],
            }}
          >
            {overdue
              ? overdueLabel(task.date, today)
              : taskDateLabel(task.date, today)}
          </Text>
        </View>
      )}
      {!!task.notes.trim() && (
        <FileText
          size={12}
          color={colors['muted-foreground']}
          accessibilityLabel="Has notes"
        />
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
