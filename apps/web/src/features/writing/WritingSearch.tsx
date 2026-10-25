import { useEffect, useRef } from 'react';
import { WRITING_SEARCH_MAX_LENGTH } from '@myactivity/shared/domain/writing-search';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { MagnifyingGlass, X } from '@/src/components/ui/icons';

export function WritingSearch({
  query,
  onChange,
  open,
  onOpenChange,
}: {
  query: string;
  onChange: (value: string) => void;
  open: boolean;
  onOpenChange: (value: boolean) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  function close() {
    onChange('');
    onOpenChange(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }
  if (!open)
    return (
      <Button
        ref={trigger}
        variant="ghost"
        size="icon-sm"
        aria-label="Search writing"
        title="Search writing"
        className="text-muted-foreground max-[760px]:size-11"
        onClick={() => onOpenChange(true)}
      >
        <MagnifyingGlass className="size-4" />
      </Button>
    );
  return (
    <div className="relative min-w-0 w-72 max-w-full max-[760px]:w-full">
      <MagnifyingGlass
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground max-[760px]:top-3.5"
      />
      <Input
        ref={input}
        type="search"
        aria-label="Search writing"
        placeholder="Search writing…"
        maxLength={WRITING_SEARCH_MAX_LENGTH}
        value={query}
        onChange={(event) => onChange(event.target.value)}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            close();
          }
          if (event.key === 'Enter') event.preventDefault();
        }}
        className="h-9 pl-9 pr-10 shadow-none max-[760px]:h-11 max-[760px]:pr-12 [&::-webkit-search-cancel-button]:appearance-none"
      />
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Close search"
        className="absolute right-0.5 top-0.5 size-8 text-muted-foreground max-[760px]:right-0 max-[760px]:top-0 max-[760px]:size-11"
        onClick={close}
      >
        <X className="size-4" />
      </Button>
    </div>
  );
}
