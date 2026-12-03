import { useEffect, useRef, useState } from 'react';
import { HoverCard } from 'radix-ui';
import { toast } from 'sonner';
import { taskTitleParts } from '@myactivity/shared/domain/task-links';
import { Check, Copy, Link } from './ui/icons';
import { floatingSurface } from './ui/styles';

function LinkMention({ url, label }: { url: string; label: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const touch = useRef(false);
  const reset = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(reset.current), []);
  return (
    <HoverCard.Root
      open={open}
      onOpenChange={setOpen}
      openDelay={150}
      closeDelay={250}
    >
      <HoverCard.Trigger asChild>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          data-no-drag
          aria-label={`Link: ${label}`}
          aria-expanded={open}
          className="pointer-events-auto relative z-10 inline-flex max-w-[min(100%,12rem)] items-center gap-1 rounded-sm align-middle text-xs leading-5 text-muted-foreground underline decoration-border underline-offset-2 hover:text-foreground hover:decoration-current focus-visible:outline-2 focus-visible:outline-ring"
          onPointerDown={(event) => {
            touch.current = event.pointerType === 'touch';
            event.stopPropagation();
          }}
          onKeyDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            if (touch.current) {
              event.preventDefault();
              setOpen((value) => !value);
            }
          }}
        >
          <Link aria-hidden="true" className="size-3 shrink-0" />
          <span className="truncate">{label}</span>
        </a>
      </HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content
          sideOffset={6}
          align="start"
          collisionPadding={12}
          className={`${floatingSurface} z-50 flex w-max max-w-[min(24rem,calc(100vw-1.5rem))] items-start gap-2 p-1.5 text-xs leading-5`}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="min-w-0 flex-1 rounded-sm px-1 py-1 break-all text-muted-foreground hover:text-foreground hover:underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-ring"
          >
            {url}
          </a>
          <button
            type="button"
            aria-label="Copy link"
            title={copied ? 'Copied' : 'Copy link'}
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                setCopied(true);
                clearTimeout(reset.current);
                reset.current = setTimeout(() => setCopied(false), 1800);
              } catch {
                toast.error('Could not copy link. Try again.');
              }
            }}
          >
            {copied ? (
              <Check aria-hidden="true" className="size-3.5 text-success" />
            ) : (
              <Copy aria-hidden="true" className="size-3.5" />
            )}
            <output className="sr-only">{copied ? 'Link copied' : ''}</output>
          </button>
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}

export function TaskTitle({ title }: { title: string }) {
  return taskTitleParts(title).map((part) =>
    part.url ? (
      <LinkMention
        key={part.start}
        url={part.url}
        label={part.label ?? part.url}
      />
    ) : (
      part.text
    ),
  );
}
