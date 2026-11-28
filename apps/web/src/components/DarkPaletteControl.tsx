import { useEffect, useId, useRef, useState } from 'react';
import {
  darkPaletteOptions,
  darkPalettes,
  type DarkPalette,
} from '@myactivity/shared/design-tokens';
import { useTheme } from '@/src/lib/theme';
import { Button } from './ui/button';
import { Check, Palette } from './ui/icons';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';

export function DarkPaletteControl() {
  const { palette, setPreview, setPreference } = useTheme();
  const [draft, setDraft] = useState<DarkPalette | null>(null);
  const titleId = useId();
  const groupName = useId();
  const checkedOption = useRef<HTMLInputElement>(null);
  const open = draft !== null;

  useEffect(() => {
    if (open) return () => setPreview(null);
  }, [open, setPreview]);

  function preview(next: DarkPalette | null) {
    setDraft(next);
    setPreview(next);
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => preview(next ? palette : null)}
    >
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground max-[760px]:size-11"
          aria-label="Dark palettes"
          title="Dark palettes"
        >
          <Palette className="size-[18px]" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-labelledby={titleId}
        align="end"
        sideOffset={8}
        collisionPadding={12}
        onOpenAutoFocus={(event) => {
          if (!checkedOption.current) return;
          event.preventDefault();
          checkedOption.current.focus();
        }}
        className="w-64 max-w-[calc(100vw-24px)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto p-0"
      >
        <header className="px-4 pt-3 pb-2">
          <h2 id={titleId} className="text-sm font-semibold">
            Dark palettes
          </h2>
        </header>
        <fieldset className="mx-2 mb-2 min-w-0 space-y-1">
          <legend className="sr-only">Preview palette</legend>
          {darkPaletteOptions.map(({ id, label }) => (
            <label
              key={id}
              className="relative flex min-h-9 cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-accent has-checked:bg-secondary has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring max-[760px]:min-h-11"
            >
              <input
                type="radio"
                className="sr-only"
                name={groupName}
                value={id}
                checked={draft === id}
                onChange={() => preview(id)}
                ref={draft === id ? checkedOption : undefined}
              />
              <span
                aria-hidden
                className="size-3 shrink-0 rounded-full"
                style={{ backgroundColor: darkPalettes[id].primary }}
              />
              <span className="flex-1">{label}</span>
              {draft === id && (
                <Check aria-hidden className="size-4 text-primary-text" />
              )}
            </label>
          ))}
        </fieldset>
        <footer className="flex items-center justify-end gap-2 border-t border-border px-3 py-2.5">
          <Button
            variant="ghost"
            size="sm"
            className="max-[760px]:h-11"
            onClick={() => preview(null)}
          >
            Cancel
          </Button>
          <Button
            size="sm"
            className="max-[760px]:h-11"
            onClick={() => {
              if (draft === null) return;
              setPreference('dark', draft);
              preview(null);
            }}
          >
            Apply palette
          </Button>
        </footer>
      </PopoverContent>
    </Popover>
  );
}
