import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from '@/src/components/ui/icons';
import { SiteIcon } from './SiteIcon';
import { taskTitleParts } from '@myactivity/shared/domain/task-links';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/src/components/ui/tooltip';

export function TaskTitle({ title }: { title: string }) {
  const links = taskTitleParts(title).filter((part) => part.url);
  if (!links.length) return null;
  return (
    <span className="task-links inline-flex min-w-0 max-w-full flex-wrap items-center gap-1">
      {links.map((part) => (
        <span
          key={part.start}
          data-no-drag
          className="inline-flex h-6 min-w-0 max-w-[min(100%,240px)] items-center rounded bg-secondary align-middle text-[12px] font-medium leading-4 text-secondary-foreground"
        >
          <Tooltip>
            <TooltipTrigger asChild>
              <a
                onPointerDown={(event) => event.stopPropagation()}
                onMouseDown={(event) => event.stopPropagation()}
                onTouchStart={(event) => event.stopPropagation()}
                onContextMenu={(event) => event.stopPropagation()}
                onKeyDown={(event) => event.stopPropagation()}
                onClick={(event) => event.stopPropagation()}
                href={part.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${part.label} (opens in new tab)`}
                className="inline-flex min-w-0 items-center gap-1 rounded-l px-1.5 py-0.5 no-underline hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                <SiteIcon url={part.url!} />
                <span className="truncate">{part.label}</span>
              </a>
            </TooltipTrigger>
            <TooltipContent className="max-w-80 break-all">
              {part.url}
            </TooltipContent>
          </Tooltip>
          <CopyLinkButton url={part.url!} label={part.label!} />
        </span>
      ))}
    </span>
  );
}

function CopyLinkButton({ url, label }: { url: string; label: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const hint =
    status === 'copied'
      ? 'Copied'
      : status === 'error'
        ? 'Could not copy. Try again.'
        : 'Copy link';
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={status === 'idle' ? `Copy link to ${label}` : hint}
          onPointerDown={(event) => event.stopPropagation()}
          onMouseDown={(event) => event.stopPropagation()}
          onTouchStart={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
          className="grid h-6 w-5 shrink-0 place-items-center rounded-r text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring max-[760px]:w-7"
          onClick={async (event) => {
            event.stopPropagation();
            if (timer.current) clearTimeout(timer.current);
            try {
              await navigator.clipboard.writeText(url);
              setStatus('copied');
            } catch {
              setStatus('error');
            }
            timer.current = setTimeout(() => setStatus('idle'), 1800);
          }}
        >
          {status === 'copied' ? (
            <Check className="size-3 text-success" aria-hidden="true" />
          ) : (
            <Copy className="size-3" aria-hidden="true" />
          )}
          <output className="sr-only">{status === 'idle' ? '' : hint}</output>
        </button>
      </TooltipTrigger>
      <TooltipContent>{hint}</TooltipContent>
    </Tooltip>
  );
}
