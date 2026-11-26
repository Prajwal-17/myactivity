import { ThemeControl } from '@/src/components/ThemeControl';
import { Button } from '@/src/components/ui/button';
import { PanelLeftOpen } from '@/src/components/ui/icons';
import { SyncStatus } from './SyncStatus';

export function WorkspaceControls({
  mobile,
  sidebarCollapsed,
  toggleSidebar,
}: {
  mobile: boolean;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      {!mobile && sidebarCollapsed && (
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label="Expand sidebar"
          aria-controls="desktop-sidebar"
          aria-expanded={false}
          onClick={toggleSidebar}
        >
          <PanelLeftOpen size={18} />
        </Button>
      )}
      <SyncStatus />
      <ThemeControl />
    </div>
  );
}
