import { Dialog as DialogPrimitive } from 'radix-ui';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/src/components/ui/sheet';
import { ArrowsInSimple, ArrowsOutSimple, X } from '@/src/components/ui/icons';
import { cn } from '@/src/lib/utils';
import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Button } from './ui/button';
export function AppDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  className = '',
  compactHeader = false,
  mobileBodyClassName = '',
  mobileFullscreen = false,
  mobileDrawer = false,
  mobileDrawerExpandable = false,
  mobileDrawerExpanded = false,
  onMobileDrawerExpandedChange,
  mobileHeaderAction,
  dialogHeaderAction,
  onOpenAutoFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
  compactHeader?: boolean;
  mobileBodyClassName?: string;
  mobileFullscreen?: boolean;
  mobileDrawer?: boolean;
  mobileDrawerExpandable?: boolean;
  mobileDrawerExpanded?: boolean;
  onMobileDrawerExpandedChange?: (expanded: boolean) => void;
  mobileHeaderAction?: ReactNode;
  dialogHeaderAction?: ReactNode;
  onOpenAutoFocus?: (event: Event) => void;
}) {
  const [internalExpanded, setInternalExpanded] = useState(false);
  const drawerExpanded = onMobileDrawerExpandedChange
    ? mobileDrawerExpanded
    : internalExpanded;
  const setDrawerExpanded = onMobileDrawerExpandedChange ?? setInternalExpanded;
  const drawerGesture = useRef<{
    pointerId: number;
    startY: number;
    startHeight: number;
  } | null>(null);
  const [drawerDragHeight, setDrawerDragHeight] = useState<number | null>(null);

  function beginDrawerGesture(event: PointerEvent<HTMLDivElement>) {
    if (!mobileDrawerExpandable || event.button !== 0) return;
    const drawer = event.currentTarget.closest<HTMLElement>(
      '[data-slot="sheet-content"]',
    );
    if (!drawer) return;
    drawerGesture.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startHeight: drawer.getBoundingClientRect().height,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrawerGesture(event: PointerEvent<HTMLDivElement>) {
    const gesture = drawerGesture.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    event.preventDefault();
    const delta = event.clientY - gesture.startY;
    const minimumHeight = window.innerHeight * 0.54;
    setDrawerDragHeight(
      Math.min(
        window.innerHeight,
        Math.max(minimumHeight, gesture.startHeight - delta),
      ),
    );
  }

  function finishDrawerGesture(
    event: PointerEvent<HTMLDivElement>,
    cancelled = false,
  ) {
    const gesture = drawerGesture.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const delta = event.clientY - gesture.startY;
    if (!cancelled) {
      if (!drawerExpanded && delta < -56) setDrawerExpanded(true);
      if (drawerExpanded && delta > 56) setDrawerExpanded(false);
    }
    drawerGesture.current = null;
    setDrawerDragHeight(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  }

  if (mobileDrawer)
    return (
      <Sheet
        open={open}
        onOpenChange={(next) => {
          if (!next) {
            drawerGesture.current = null;
            setDrawerDragHeight(null);
            setDrawerExpanded(false);
          }
          onOpenChange(next);
        }}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          data-expanded={drawerExpanded || undefined}
          {...(!description ? { 'aria-describedby': undefined } : {})}
          className={`task-mobile-drawer gap-0 transition-[height,border-radius] duration-200 ease-drawer motion-reduce:transition-none overflow-hidden border-x-0 border-b-0 bg-popover p-0 outline-none [&_.task-composer]:rounded-none [&_.task-composer]:border-0 [&_.task-composer]:bg-transparent [&_.task-composer]:shadow-none ${drawerExpanded ? 'h-dvh max-h-none rounded-none border-t-0 pt-[env(safe-area-inset-top)]' : mobileDrawerExpandable ? 'h-[82dvh] max-h-[92dvh] rounded-t-[18px]' : 'min-h-[54dvh] max-h-[92dvh] rounded-t-[18px]'}`}
          style={
            drawerDragHeight === null
              ? undefined
              : {
                  height: drawerDragHeight + 'px',
                  maxHeight: '100dvh',
                  transition: 'none',
                }
          }
          onOpenAutoFocus={onOpenAutoFocus}
        >
          <div
            className={`flex h-5 shrink-0 items-center justify-center ${mobileDrawerExpandable ? 'cursor-ns-resize touch-none select-none' : ''}`}
            aria-hidden="true"
            onPointerDown={beginDrawerGesture}
            onPointerMove={moveDrawerGesture}
            onPointerUp={(event) => finishDrawerGesture(event)}
            onPointerCancel={(event) => finishDrawerGesture(event, true)}
          >
            <div
              className={`h-1 w-9 rounded-full ${drawerExpanded ? 'bg-input/70' : 'bg-input'}`}
            />
          </div>
          <SheetHeader
            className={`shrink-0 flex-row items-center gap-3 px-5 text-left ${compactHeader ? 'pb-2 pt-0' : 'border-b border-border py-3'}`}
          >
            <div className="min-w-0 flex-1 py-1">
              <SheetTitle
                className={
                  compactHeader
                    ? 'truncate text-xs font-medium text-muted-foreground'
                    : 'truncate text-[16px] font-semibold tracking-[-0.2px]'
                }
              >
                {title}
              </SheetTitle>
              {description && (
                <SheetDescription className="mt-0.5 max-w-[48ch] text-[12px] leading-5">
                  {description}
                </SheetDescription>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {mobileHeaderAction}
              {mobileDrawerExpandable && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8 text-muted-foreground"
                  aria-label={
                    drawerExpanded ? 'Restore drawer size' : 'Expand drawer'
                  }
                  title={
                    drawerExpanded ? 'Restore drawer size' : 'Expand drawer'
                  }
                  onClick={() => setDrawerExpanded(!drawerExpanded)}
                >
                  {drawerExpanded ? (
                    <ArrowsInSimple className="size-4" />
                  ) : (
                    <ArrowsOutSimple className="size-4" />
                  )}
                </Button>
              )}
              <SheetClose asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8 text-muted-foreground"
                  aria-label="Close"
                >
                  <X className="size-4" />
                </Button>
              </SheetClose>
            </div>
          </SheetHeader>
          <div
            className={cn(
              'min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(18px,env(safe-area-inset-bottom))] pt-4',
              mobileBodyClassName,
            )}
          >
            {children}
          </div>
        </SheetContent>
      </Sheet>
    );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={!dialogHeaderAction}
        className={`w-[calc(100%-2rem)] max-w-[450px] sm:max-w-[450px] ${mobileFullscreen ? 'max-[760px]:inset-0 max-[760px]:h-dvh max-[760px]:w-screen max-[760px]:max-h-none max-[760px]:max-w-none max-[760px]:translate-x-0 max-[760px]:translate-y-0 max-[760px]:flex max-[760px]:min-h-0 max-[760px]:flex-col max-[760px]:overflow-hidden max-[760px]:rounded-none max-[760px]:border-0 max-[760px]:shadow-none' : 'max-[760px]:max-h-[85dvh] max-[760px]:overflow-y-auto'} ${className}`}
        {...(!description ? { 'aria-describedby': undefined } : {})}
        onOpenAutoFocus={onOpenAutoFocus}
      >
        <DialogHeader
          className={
            compactHeader
              ? ''
              : '-mx-(--ui-dialog-inset) -mt-(--ui-dialog-inset) border-b border-(--ui-edge) px-(--ui-dialog-inset) py-3'
          }
        >
          {dialogHeaderAction ? (
            <div className="flex min-w-0 items-center justify-between gap-3">
              <DialogTitle className="min-w-0 flex-1 truncate pr-0">
                {title}
              </DialogTitle>
              <div className="flex shrink-0 items-center gap-2">
                {dialogHeaderAction}
                <span
                  aria-hidden="true"
                  className="mx-0.5 h-4 w-px bg-border"
                />
                <DialogPrimitive.Close asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Close"
                    className="text-muted-foreground max-[760px]:size-10"
                  >
                    <X className="size-4" />
                  </Button>
                </DialogPrimitive.Close>
              </div>
            </div>
          ) : (
            <DialogTitle>{title}</DialogTitle>
          )}
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
