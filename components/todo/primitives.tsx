'use client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { X, Check } from 'lucide-react';
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { iconButtonClass } from './styles';
function useOverlayBack(open: boolean, onClose: () => void) {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    if (!open) return;
    const previous = history.state;
    const id = crypto.randomUUID();
    history.pushState(
      {
        ...previous,
        todoOverlay: id,
        todoTaskDepth: (previous?.todoTaskDepth ?? 0) + 1,
      },
      '',
      location.href,
    );
    const back = () => {
      if (history.state?.todoOverlay !== id) closeRef.current();
    };
    window.addEventListener('popstate', back);
    return () => {
      window.removeEventListener('popstate', back);
      if (history.state?.todoOverlay === id)
        history.replaceState(
          previous?.todoTask
            ? { ...previous, todoTaskDepth: (previous.todoTaskDepth ?? 0) + 1 }
            : previous,
          '',
          location.href,
        );
    };
  }, [open]);
}

export function Modal({
  open,
  onClose,
  title,
  children,
  className = '',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  useOverlayBack(open, onClose);
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className={`flex max-h-[min(760px,calc(100dvh-24px))] w-[min(400px,calc(100vw-24px))] max-w-[calc(100vw-24px)] flex-col gap-0 rounded-xl border border-border bg-popover p-0 shadow-2xl shadow-black/65 ring-0 max-[767px]:top-auto! max-[767px]:bottom-0! max-[767px]:left-0! max-[767px]:max-h-[92dvh] max-[767px]:w-full max-[767px]:max-w-none max-[767px]:translate-x-0! max-[767px]:translate-y-0! max-[767px]:rounded-t-2xl max-[767px]:rounded-b-none max-[767px]:pb-[env(safe-area-inset-bottom)] ${className}`}
      >
        <DialogHeader className="flex-row items-center justify-between px-5 pt-[18px] pb-2.5 text-foreground max-[767px]:px-[22px]">
          <DialogTitle className="m-0 text-[15px] font-semibold max-[767px]:text-base">
            {title}
          </DialogTitle>
          <DialogClose
            render={
              <Button variant="ghost" size="icon" className={iconButtonClass} />
            }
            aria-label="Close dialog"
          >
            <X size={18} />
          </DialogClose>
        </DialogHeader>
        <div
          data-modal-body
          className="overflow-y-auto px-5 pt-1 pb-5 text-xs [&_[data-slot=field]]:my-2.5 [&_[data-slot=field]]:gap-1.5 [&_[data-slot=field]]:text-xs [&_[data-slot=field-label]]:font-medium [&_[data-slot=field-label]]:text-muted-foreground max-[767px]:px-6 max-[767px]:pt-[7px] max-[767px]:pb-6 max-[767px]:[&_[data-slot=input]]:min-h-[42px] max-[767px]:[&_[data-slot=input]]:text-base max-[767px]:[&_[data-slot=select-trigger]]:min-h-[42px] max-[767px]:[&_[data-slot=field]]:my-[13px]"
        >
          {children}
        </div>
      </DialogContent>
    </Dialog>
  );
}
export type MenuAction = {
  label: string;
  action: () => void;
  danger?: boolean;
  checked?: boolean;
  disabled?: boolean;
};
export function ActionMenu({
  label,
  children,
  actions,
  open,
  onOpenChange,
  triggerClassName = '',
}: {
  label: string;
  children: ReactNode;
  actions: MenuAction[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  triggerClassName?: string;
}) {
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className={`${iconButtonClass} ${triggerClassName}`}
          />
        }
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        sideOffset={5}
        align="end"
        className="max-h-[80dvh] min-w-[190px] overflow-y-auto rounded-[9px] border border-border bg-surface-raised p-[5px] text-xs text-foreground shadow-2xl shadow-black/50 ring-0 max-[767px]:max-h-[75dvh] max-[767px]:w-full max-[767px]:rounded-xl max-[767px]:p-[7px]"
      >
        {actions.map((a, i) => (
          <DropdownMenuItem
            key={`${a.label}-${i}`}
            disabled={a.disabled}
            className={`min-h-[31px] justify-between px-[11px] py-2 data-[highlighted]:bg-accent data-[highlighted]:text-foreground max-[767px]:min-h-[43px] max-[767px]:px-3.5 max-[767px]:py-[9px] max-[767px]:text-[13px] ${a.danger ? 'text-destructive' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              a.action();
            }}
          >
            {a.label}
            {a.checked && <Check size={14} />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const compactSnapshot = () => window.matchMedia('(max-width: 1199px)').matches;
const subscribeCompact = (callback: () => void) => {
  const query = window.matchMedia('(max-width: 1199px)');
  query.addEventListener('change', callback);
  return () => query.removeEventListener('change', callback);
};
export function NavigationSheet({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const compact = useSyncExternalStore(
    subscribeCompact,
    compactSnapshot,
    () => false,
  );
  useOverlayBack(compact && open, onClose);
  if (!compact)
    return (
      <aside
        className="flex w-[240px] flex-[0_0_240px] flex-col overflow-y-auto border-r border-sidebar-border bg-sidebar px-4 pb-3"
        aria-label="Lists"
      >
        {children}
      </aside>
    );
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <SheetContent
        side="left"
        showCloseButton={false}
        className="z-[65] w-[min(280px,88vw)] max-w-[280px] gap-0 overflow-y-auto border-r border-sidebar-border bg-sidebar px-4 pt-[calc(10px+env(safe-area-inset-top))] pb-[calc(12px+env(safe-area-inset-bottom))] shadow-2xl shadow-black/55"
      >
        <SheetTitle className="sr-only">Lists</SheetTitle>
        {children}
      </SheetContent>
    </Sheet>
  );
}
