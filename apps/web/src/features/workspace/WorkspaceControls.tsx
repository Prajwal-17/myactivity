import { SyncStatus } from './SyncStatus';
import { ThemeControl } from '@/src/components/ThemeControl';
import { Button } from '@/src/components/ui/button';
import { Keyboard } from '@/src/components/ui/icons';

/* Right-aligned toolbar status that surfaces sync trouble only while it
   exists. Theme and shortcuts live in the sidebar's account menu; the
   expand control sits at the toolbar's leading edge. */
export function WorkspaceControls({
  mobile,
  onShortcuts,
}: {
  mobile: boolean;
  onShortcuts: () => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      <SyncStatus />
      {mobile && (
        <>
          <Button
            variant="ghost"
            size="icon"
            className="size-11"
            aria-label="Keyboard shortcuts"
            onClick={onShortcuts}
          >
            <Keyboard size={18} />
          </Button>
          <ThemeControl />
        </>
      )}
    </div>
  );
}
