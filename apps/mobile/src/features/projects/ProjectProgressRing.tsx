import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useTheme } from '@/providers/ThemeProvider';

export function ProjectProgressRing({ projectId }: { projectId: string }) {
  const { tasks } = useWorkspace();
  const { colors } = useTheme();
  const projectTasks = tasks.filter(
    (task) => task.projectId === projectId && !task.parentId,
  );
  const completed = projectTasks.filter((task) => task.done).length;
  const fraction = projectTasks.length ? completed / projectTasks.length : 0;
  const circumference = 2 * Math.PI * 7;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={`${completed} of ${projectTasks.length} tasks completed`}
      accessibilityValue={{
        min: 0,
        max: projectTasks.length || 1,
        now: completed,
      }}
    >
      <Svg width={20} height={20} viewBox="0 0 20 20">
        <Circle
          cx={10}
          cy={10}
          r={7}
          stroke={colors['muted-foreground']}
          strokeOpacity={0.25}
          strokeWidth={2}
          fill="none"
        />
        <Circle
          cx={10}
          cy={10}
          r={7}
          stroke={colors['project-blue']}
          strokeWidth={2}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - fraction)}
          rotation={-90}
          origin="10, 10"
        />
      </Svg>
    </View>
  );
}
