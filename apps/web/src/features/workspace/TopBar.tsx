import { Logo } from '@/src/components/Logo';
import { ThemeControl } from '@/src/components/ThemeControl';
import { Button } from '@/src/components/ui/button';
import { Kbd } from '@/src/components/ui/kbd';
import {
  MagnifyingGlass,
  PanelLeftClose,
  PanelLeftOpen,
} from '@/src/components/ui/icons';
import { SyncStatus } from './SyncStatus';
import { useWorkspaceCommands } from './WorkspaceCommands';

/* Top bar (plans/02 §1): the rail plane's horizontal arm. Hamburger + wordmark
 * on the left, the ⌘K search well centered, sync status and theme on the
 * right. The account entry lives in the sidebar's account block. */
export function TopBar({
  mobile,
  sidebarCollapsed,
  toggleSidebar,
}: {
  mobile: boolean;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
}) {
  const openCommands = useWorkspaceCommands();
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
          aria-label={
            sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'
          }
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
      {!mobile && (
        <button
          type="button"
          className="mx-auto hidden h-9 w-[min(560px,42vw)] items-center gap-2.5 rounded-full bg-secondary px-4 text-left text-[13px] text-muted-foreground transition-colors duration-feedback hover:bg-accent min-[761px]:flex"
          onClick={openCommands}
          aria-label="Search tasks and commands"
        >
          <MagnifyingGlass className="size-4" />
          <span className="flex-1 truncate">Search tasks…</span>
          <Kbd className="border-0 bg-transparent">⌘K</Kbd>
        </button>
      )}
      <div className="flex shrink-0 items-center gap-1 min-[761px]:ml-auto">
        <SyncStatus />
        <ThemeControl />
      </div>
    </header>
  );
}
