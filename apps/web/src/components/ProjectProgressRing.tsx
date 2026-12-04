import { projectTaskCounts } from '@/src/lib/project-task-counts';
import { cn } from '@/src/lib/utils';
import { useStore } from '@/src/store';

export function ProjectProgressRing({
  projectId,
  className,
}: {
  projectId: string;
  className?: string;
}) {
  const progress = useStore(({ tasks }) => {
    const count = projectTaskCounts(tasks).get(projectId);
    return count ? (count.total - count.open) / count.total : null;
  });
  const complete = progress === 1;
  const radius = 7.5;
  const sweep = (progress ?? 0) * 2 * Math.PI;

  return (
    <svg
      aria-hidden="true"
      data-slot="project-progress"
      viewBox="0 0 20 20"
      fill="none"
      className={cn(
        'size-[18px] shrink-0 text-project-blue forced-colors:text-[CanvasText] forced-colors:forced-color-adjust-none',
        className,
      )}
    >
      <circle
        cx="10"
        cy="10"
        r={radius}
        fill={complete ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.75"
        strokeDasharray={progress === null ? '1.25 2.1' : undefined}
        opacity={complete ? 1 : 0.6}
      />
      {progress !== null && progress > 0 && !complete && (
        <path
          d={`M 10 10 V ${10 - radius} A ${radius} ${radius} 0 ${progress > 0.5 ? 1 : 0} 1 ${10 + radius * Math.sin(sweep)} ${10 - radius * Math.cos(sweep)} Z`}
          fill="currentColor"
        />
      )}
    </svg>
  );
}
