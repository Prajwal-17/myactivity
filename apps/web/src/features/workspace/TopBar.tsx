import { Logo } from '@/src/components/Logo';
import { ThemeControl } from '@/src/components/ThemeControl';
import { Button } from '@/src/components/ui/button';
import { PanelLeftClose, PanelLeftOpen } from '@/src/components/ui/icons';
import { SyncStatus } from './SyncStatus';

/* Top bar (plans/02 §1): the rail plane's horizontal arm. Hamburger + wordmark
 * on the left, sync status and theme on the right. The account entry lives
 * in the sidebar's account block. */
export function TopBar({
  mobile,
  sidebarCollapsed,
  toggleSidebar,
}: {
  mobile: boolean;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
}) {
  return (
    <header
      data-top-bar
      className="fixed inset-x-0 top-0 z-30 flex h-12 items-center gap-3 bg-sidebar px-3 [border-bottom:1px_solid_var(--sidebar-border)]"
    >
      {!mobile && (
        <Button
          variant="ghost"
          size="icon"
          className="size-8 shrink-0 rounded-full text-sidebar-foreground hover:bg-secondary hover:text-foreground"
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-controls="desktop-sidebar"
          aria-expanded={!sidebarCollapsed}
          onClick={toggleSidebar}
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen size={18} />
          ) : (
            <PanelLeftClose size={18} />
          )}
        </Button>
      )}
      <Logo small />
      <div className="ml-auto flex shrink-0 items-center gap-1">
        <SyncStatus />
        <ThemeControl />
      </div>
    </header>
  );
}
