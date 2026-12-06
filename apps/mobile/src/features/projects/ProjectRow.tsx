import { useMemo } from 'react';
import { FolderOpen } from '@/components/ui/filled-icons';
import { NavigationRow } from '@/components/ui/NavigationRow';
import { useTheme } from '@/providers/ThemeProvider';
import { useWorkspace } from '@/features/workspace/workspace-context';

export function useProjectCounts() {
  const { tasks } = useWorkspace();
  return useMemo(() => {
    const counts = new Map<string, { completed: number; total: number }>();
    for (const task of tasks) {
      if (!task.projectId) continue;
      const count = counts.get(task.projectId) ?? { completed: 0, total: 0 };
      count.total++;
      if (task.done) count.completed++;
      counts.set(task.projectId, count);
    }
    return counts;
  }, [tasks]);
}

export function ProjectRow({
  title,
  count,
  archived,
  onPress,
  showChevron,
}: {
  title: string;
  count?: { completed: number; total: number };
  archived?: boolean;
  showChevron?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const progress = count ? `${count.completed}/${count.total}` : undefined;
  return (
    <NavigationRow
      title={title}
      accessibilityLabel={[
        `Open project ${title}`,
        archived && 'Archived',
        count && `${count.completed} of ${count.total} tasks completed`,
      ]
        .filter(Boolean)
        .join(', ')}
      leading={<FolderOpen size={21} color={colors['project-blue']} />}
      detail={archived ? 'Archived' : progress}
      showChevron={showChevron}
      onPress={onPress}
    />
  );
}
