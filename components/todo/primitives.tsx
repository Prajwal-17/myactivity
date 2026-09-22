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
      <DialogContent showCloseButton={false} className={`modal ${className}`}>
        <DialogHeader className="modal-header">
          <DialogTitle>{title}</DialogTitle>
          <DialogClose
            render={
              <Button variant="ghost" size="icon" className="icon-button" />
            }
            aria-label="Close dialog"
          >
            <X size={18} />
          </DialogClose>
        </DialogHeader>
        <div className="modal-body">{children}</div>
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
}: {
  label: string;
  children: ReactNode;
  actions: MenuAction[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" className="icon-button" />}
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </DropdownMenuTrigger>
      <DropdownMenuContent sideOffset={5} align="end" className="context-menu">
        {actions.map((a, i) => (
          <DropdownMenuItem
            key={`${a.label}-${i}`}
            disabled={a.disabled}
            className={a.danger ? 'danger' : ''}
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
      <aside className="list-sidebar" aria-label="Lists">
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
        className="navigation-sheet"
      >
        <SheetTitle className="sr-only">Lists</SheetTitle>
        {children}
      </SheetContent>
    </Sheet>
  );
}

const mobileSnapshot = () => window.matchMedia('(max-width: 767px)').matches;
const subscribeMobile = (callback: () => void) => {
  const query = window.matchMedia('(max-width: 767px)');
  query.addEventListener('change', callback);
  return () => query.removeEventListener('change', callback);
};
export function TaskDetailsPanel({
  children,
  onClose,
}: {
  children: ReactNode;
  onClose: () => void;
}) {
  const mobile = useSyncExternalStore(
    subscribeMobile,
    mobileSnapshot,
    () => false,
  );
  if (!mobile) return <div className="detail-wrapper">{children}</div>;
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="task-details-drawer"
        initialFocus={false}
      >
        <SheetTitle className="sr-only">Task details</SheetTitle>
        <div className="drawer-grip" aria-hidden="true" />
        {children}
      </SheetContent>
    </Sheet>
  );
}
