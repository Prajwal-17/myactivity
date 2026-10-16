import { useEffect, useState } from 'react';
import { Button } from './ui/button';
import { Check, Copy, TriangleAlertIcon } from './ui/icons';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';

export function CopyTextButton({
  text,
  label,
  className = '',
  disabled = false,
}: {
  text: string;
  label: string;
  className?: string;
  disabled?: boolean;
}) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  useEffect(() => {
    if (status === 'idle') return;
    const timer = setTimeout(() => setStatus('idle'), 3000);
    return () => clearTimeout(timer);
  }, [status]);
  const feedback =
    status === 'copied'
      ? 'Copied'
      : status === 'error'
        ? 'Could not copy. Allow clipboard access and try again.'
        : label;
  const Icon =
    status === 'copied' ? Check : status === 'error' ? TriangleAlertIcon : Copy;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={`size-8 shrink-0 text-muted-foreground max-[760px]:size-10 ${className}`}
          aria-label={label}
          disabled={disabled || !text.trim()}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text.trim());
              setStatus('copied');
            } catch {
              setStatus('error');
            }
          }}
        >
          <Icon className="size-4" />
          <output className="sr-only">
            {status === 'idle' ? '' : feedback}
          </output>
        </Button>
      </TooltipTrigger>
      <TooltipContent>{feedback}</TooltipContent>
    </Tooltip>
  );
}
