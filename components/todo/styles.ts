export const iconButtonClass =
  'icon-button inline-flex size-[30px] shrink-0 items-center justify-center rounded-[7px] p-[5px] text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground';

export const primaryButtonClass =
  'min-h-[34px] rounded-[7px] bg-primary px-[17px] text-primary-foreground shadow-md shadow-black/20 hover:bg-primary/90';

export const modalActionsClass =
  'mt-[18px] flex items-center justify-between gap-2.5 text-xs max-[767px]:[&_button]:min-h-10 max-[767px]:[&_button]:text-[13px]';

export const formRowClass =
  'flex gap-3 [&>[data-slot=field]]:min-w-0 [&>[data-slot=field]]:flex-1';

export const formHintClass =
  'mt-4 text-[10px] leading-[1.7] text-muted-foreground max-[767px]:text-[11px]';

export const taskCheckClass =
  "task-check relative grid size-[23px] flex-[0_0_23px] place-items-center rounded-[5px] border border-muted-foreground bg-transparent p-0 text-primary-foreground hover:border-primary max-[767px]:size-[19px] max-[767px]:flex-[0_0_19px] max-[767px]:before:absolute max-[767px]:before:-inset-3 max-[767px]:before:content-['']";

export const dropTargetClass =
  'outline outline-1 outline-signal bg-primary/10';
