import { View } from 'react-native';
import { Circle as CircleIcon } from 'lucide-react-native';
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
      <CircleIcon
        size={(size * 16) / 18}
        color={fill}
        strokeWidth={2.565}
        style={{ position: 'absolute', top: size / 18, left: size / 18 }}
      />
      {progress > 0 && (
        <Svg
          width={size}
          height={size}
          viewBox="0 0 20 20"
          style={{ position: 'absolute', top: 0, left: 0 }}
          pointerEvents="none"
        >
          {progress === 1 ? (
            <Circle cx={10} cy={10} r={radius} fill={fill} />
          ) : (
            <Path
              d={`M 10 10 V ${10 - radius} A ${radius} ${radius} 0 ${progress > 0.5 ? 1 : 0} 1 ${10 + radius * Math.sin(sweep)} ${10 - radius * Math.cos(sweep)} Z`}
              fill={fill}
            />
          )}
        </Svg>
      )}
    </View>
  );
}
