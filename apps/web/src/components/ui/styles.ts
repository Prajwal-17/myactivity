export const controlFocus =
  'outline-hidden focus-visible:ring-2 focus-visible:ring-(--ui-focus)';

export const buttonFocus = `${controlFocus} focus-visible:ring-(--ui-focus)/70`;

export const iconTone = {
  action: 'text-(--ui-selected-ink)',
  info: 'text-muted-foreground',
  success: 'text-success',
  warning: 'text-foreground',
  danger: 'text-(--ui-danger-ink)',
};

export const fieldSurface = `${controlFocus} focus-visible:ring-(--ui-focus)/25 rounded-md border border-(--ui-control-edge) bg-(--ui-field) px-2.5 text-(--ui-ink) placeholder:text-(--ui-muted) contrast-more:border-(--ui-muted) hover:enabled:border-(--ui-control-edge-hover) focus-visible:border-(--ui-focus) aria-invalid:border-(--ui-invalid-edge) aria-invalid:hover:enabled:border-(--ui-invalid-edge) aria-invalid:focus-visible:border-(--ui-danger-focus) aria-invalid:focus-visible:ring-(--ui-danger-focus)/35`;

export const floatingSurface =
  'rounded-lg bg-(--ui-surface) text-(--ui-ink) shadow-(--ui-popover-shadow) forced-colors:outline';

export const modalSurface =
  'fixed top-1/2 left-1/2 z-50 grid max-h-[85dvh] w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-2.5 overflow-y-auto rounded-xl bg-(--ui-dialog) p-(--ui-dialog-inset) text-(--ui-ink) shadow-(--ui-dialog-shadow) outline-hidden forced-colors:outline duration-panel ease-out data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0';

export const dialogHeader = 'flex flex-col gap-1 text-left';
export const dialogTitle = 'text-[15px] leading-5 font-semibold';
export const dialogDescription = 'text-[13px] leading-[19px] text-(--ui-muted)';
export const dialogFooter = 'flex flex-wrap items-center justify-end gap-2';

export const overlaySurface =
  'fixed inset-0 z-50 bg-(--ui-scrim) duration-panel ease-out data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0';

export const overlayCloseButton =
  'absolute top-2 right-2 rounded-sm max-mobile:size-10 text-(--ui-muted)';

export const commandOverlay = 'backdrop-blur-sm motion-reduce:animate-none';

export const commandDialog =
  'top-[max(1rem,calc(50%_-_11rem))] flex max-h-[calc(100dvh-2rem)] translate-y-0 flex-col gap-0 overflow-hidden p-0 sm:max-w-[30rem] motion-reduce:animate-none';

export const menuItemState =
  'rounded-inset outline-hidden select-none data-[highlighted]:bg-(--ui-menu-hover) data-[highlighted]:text-(--ui-ink) data-[disabled]:pointer-events-none data-[disabled]:opacity-50';

export const menuSurface = `${floatingSurface} z-50 overflow-x-hidden overflow-y-auto overscroll-contain p-(--ui-container-inset) [--ui-container-inset:0.125rem] [--ui-container-radius:var(--ui-radius-popover)] outline-hidden motion-safe:duration-feedback motion-safe:ease-out motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0 motion-safe:data-[state=open]:zoom-in-[0.985]`;

export const menuRow =
  'relative flex min-h-7 cursor-default items-center gap-1.5 px-1.5 py-1 text-[13px] leading-5 data-[highlighted]:active:bg-(--ui-pressed) max-mobile:min-h-11 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*="size-"])]:size-3.5';

export const menuDangerState =
  'data-[variant=destructive]:text-(--ui-danger-ink) data-[variant=destructive]:data-[highlighted]:bg-(--ui-danger) data-[variant=destructive]:data-[highlighted]:text-(--ui-danger-ink) data-[variant=destructive]:data-[highlighted]:active:bg-(--ui-danger-pressed)';

export const menuDivider = 'mx-1.5 my-0.5 h-px bg-(--ui-edge)';
