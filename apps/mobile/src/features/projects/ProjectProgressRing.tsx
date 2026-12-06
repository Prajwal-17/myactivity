import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useTheme } from '@/providers/ThemeProvider';

export function ProjectProgressRing({
  projectId,
  size = 18,
}: {
  projectId: string;
  size?: number;
}) {
  const { tasks } = useWorkspace();
  const { colors } = useTheme();
  const projectTasks = tasks.filter((task) => task.projectId === projectId);
  const completed = projectTasks.filter((task) => task.done).length;
  const progress = projectTasks.length ? completed / projectTasks.length : 0;
  const radius = 4.9;
  const sweep = progress * 2 * Math.PI;
  const fill = colors['project-blue'];

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={`${completed} of ${projectTasks.length} tasks completed`}
      accessibilityValue={{
        min: 0,
        max: projectTasks.length || 1,
        now: completed,
      }}
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size} viewBox="0 0 20 20" pointerEvents="none">
        <Circle
          cx={10}
          cy={10}
          r={8}
          stroke={fill}
          strokeWidth={1.7}
          fill="none"
        />
        {progress > 0 &&
          (progress === 1 ? (
            <Circle cx={10} cy={10} r={radius} fill={fill} />
          ) : (
            <Path
              d={`M 10 10 V ${10 - radius} A ${radius} ${radius} 0 ${progress > 0.5 ? 1 : 0} 1 ${10 + radius * Math.sin(sweep)} ${10 - radius * Math.cos(sweep)} Z`}
              fill={fill}
            />
          ))}
      </Svg>
    </View>
  );
}
