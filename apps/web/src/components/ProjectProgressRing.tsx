import { cn } from '@/src/lib/utils';

export function ProjectProgressRing({
  progress,
  className,
}: {
  progress: number | null;
  className?: string;
}) {
  const complete = progress === 1;

  return (
    <svg
      aria-hidden="true"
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
        r="7.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeDasharray={progress === null ? '1.25 2.1' : undefined}
        className={progress ? 'opacity-35' : 'opacity-60'}
      />
      {progress !== null && progress > 0 && (
        <circle
          cx="10"
          cy="10"
          r="7.5"
          pathLength="1"
          transform="rotate(-90 10 10)"
          fill="currentColor"
          fillOpacity={complete ? 0.18 : 0.07}
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeDasharray={`${progress} 1`}
          className="transition-[stroke-dasharray,fill-opacity] duration-panel ease-out motion-reduce:transition-none"
        />
      )}
      {complete && (
        <path
          d="m6.8 10 2.1 2.1 4.3-4.3"
          stroke="currentColor"
          strokeWidth="1.55"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
