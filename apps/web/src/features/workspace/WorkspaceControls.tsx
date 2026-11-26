import { ThemeControl } from '@/src/components/ThemeControl';
import { Button } from '@/src/components/ui/button';
import { Keyboard, PanelLeftOpen } from '@/src/components/ui/icons';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/src/components/ui/tooltip';
import { SyncStatus } from './SyncStatus';

export function WorkspaceControls({
  mobile,
  sidebarCollapsed,
  toggleSidebar,
  onShortcuts,
}: {
  mobile: boolean;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  onShortcuts: () => void;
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
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-9 text-muted-foreground"
            aria-label="Keyboard shortcuts"
            onClick={onShortcuts}
          >
            <Keyboard size={18} />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={6}>
          Keyboard shortcuts (Alt /)
        </TooltipContent>
      </Tooltip>
      <ThemeControl />
    </div>
  );
}
