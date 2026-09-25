import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import type { ReactNode } from 'react';
export function AppDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  className = '',
  mobileFullscreen = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
  mobileFullscreen?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-mobile-fullscreen={mobileFullscreen || undefined}
        className={`app-dialog w-[calc(100%-2rem)] max-w-[450px] gap-[20px] ${mobileFullscreen ? 'max-[760px]:inset-0 max-[760px]:h-dvh max-[760px]:w-screen max-[760px]:max-h-none max-[760px]:max-w-none max-[760px]:translate-x-0 max-[760px]:translate-y-0 max-[760px]:flex max-[760px]:min-h-0 max-[760px]:flex-col max-[760px]:rounded-none max-[760px]:border-0 max-[760px]:shadow-none' : 'max-[760px]:max-h-[85dvh] max-[760px]:[overflow-y:auto]'} ${className}`}
        {...(!description ? { 'aria-describedby': undefined } : {})}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
