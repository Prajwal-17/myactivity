import { SyncStatus } from './SyncStatus';
import { ThemeControl } from '@/src/components/ThemeControl';
import { DarkPaletteControl } from '@/src/components/DarkPaletteControl';
import { Button } from '@/src/components/ui/button';
import { Keyboard } from '@/src/components/ui/icons';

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
      {mobile ? (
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
      ) : (
        <DarkPaletteControl />
      )}
    </div>
  );
}
