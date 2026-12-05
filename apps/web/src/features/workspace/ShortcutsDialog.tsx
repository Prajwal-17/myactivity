import { Button } from '@/src/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/src/components/ui/dialog';
import { X } from '@/src/components/ui/icons';
import { controlFocus } from '@/src/components/ui/styles';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { ShortcutReference } from './ShortcutReference';

export function ShortcutsDialog({
  open,
  onOpenChange,
  onRestoreFocus,
  mobile,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRestoreFocus: () => void;
  mobile: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        overlayClassName="motion-reduce:animate-none"
        className="flex w-[min(27rem,calc(100%-2rem))] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none desktop:w-[min(40rem,calc(100%-2rem))] motion-reduce:animate-none"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus();
        }}
      >
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-(--ui-edge) py-2 pe-2 ps-4 desktop:py-3 desktop:pe-4 desktop:ps-6">
          <DialogTitle className="pr-0 text-xl leading-7 tracking-[-0.02em]">
            Keyboard shortcuts
          </DialogTitle>
          <DialogPrimitive.Close asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Close"
              className="text-muted-foreground max-mobile:size-11"
            >
              <X aria-hidden="true" />
            </Button>
          </DialogPrimitive.Close>
        </header>
        <section
          aria-label="Available shortcuts"
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- The reference can overflow and must be keyboard-scrollable.
          tabIndex={0}
          className={`${controlFocus} min-h-0 overflow-y-auto overscroll-contain px-4 pt-4 pb-5 focus-visible:ring-inset desktop:px-6 desktop:pt-5 desktop:pb-6`}
        >
          <ShortcutReference
            className="gap-x-8 gap-y-5 desktop:grid-cols-2"
            mobile={mobile}
          />
        </section>
      </DialogContent>
    </Dialog>
  );
}
