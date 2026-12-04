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
    return count ? (count.total - count.open) / count.total : 0;
  });
  const fillRadius = 4.9;
  const sweep = progress * 2 * Math.PI;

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
      <circle cx="10" cy="10" r="7.4" stroke="currentColor" strokeWidth="1.9" />
      {progress === 1 ? (
        <circle cx="10" cy="10" r={fillRadius} fill="currentColor" />
      ) : progress > 0 ? (
        <path
          d={`M 10 10 V ${10 - fillRadius} A ${fillRadius} ${fillRadius} 0 ${progress > 0.5 ? 1 : 0} 1 ${10 + fillRadius * Math.sin(sweep)} ${10 - fillRadius * Math.cos(sweep)} Z`}
          fill="currentColor"
        />
      ) : null}
    </svg>
  );
}
