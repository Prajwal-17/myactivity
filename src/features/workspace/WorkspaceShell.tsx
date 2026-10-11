'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { Navigation } from '@/src/components/Navigation';
import { MobileNavigation } from '@/src/components/MobileNavigation';
import { Button } from '@/src/components/ui/button';
import { PanelLeftOpen } from '@/src/components/ui/icons';
import { TaskEditor } from '@/src/components/TaskEditor';
import { ProjectEditor } from '@/src/components/ProjectEditor';
import { ThemeControl } from '@/src/components/ThemeControl';
import type { Project } from '@/src/types';
import { ShortcutsDialog } from './ShortcutsDialog';
import { AccountBoundary } from './AccountBoundary';
import { useWorkspaceSession } from './WorkspaceSession';
import { useWorkspaceNavigation } from './navigation';

export function useMobilePlanning() {
  const [mobile, setMobile] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(max-width:760px)').matches,
  );
  useEffect(() => {
    const query = window.matchMedia('(max-width:760px)');
    const change = () => setMobile(query.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);
  return mobile;
}
export function WorkspaceShell({ children }: { children: ReactNode }) {
  const { sidebarCollapsed, setSidebarCollapsed } = useWorkspaceSession();
  const { navigate } = useWorkspaceNavigation();
  const mobile = useMobilePlanning();
  const [adding, setAdding] = useState(false),
    [shortcuts, setShortcuts] = useState(false);
  const [project, setProject] = useState<Partial<Project> | null>(null);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.key.toLowerCase() === 'b') {
        event.preventDefault();
        setSidebarCollapsed((s) => !s);
      }
      if (event.altKey && event.key.toLowerCase() === 'n') {
        event.preventDefault();
        setAdding(true);
      }
      if (event.altKey && event.key === '/') {
        event.preventDefault();
        setShortcuts(true);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [setSidebarCollapsed]);
  return (
    <AccountBoundary>
      <div className="app-shell flex min-h-dvh [--sidebar-width:248px]">
        <aside
          aria-label="Workspace sidebar"
          aria-hidden={sidebarCollapsed || mobile}
          inert={sidebarCollapsed || mobile}
          className={`fixed inset-y-0 left-0 z-20 w-[var(--sidebar-width)] border-r border-sidebar-border bg-sidebar transition-transform motion-reduce:transition-none max-[760px]:hidden ${sidebarCollapsed ? '-translate-x-full' : ''}`}
        >
          <Navigation
            collapsed={false}
            mobile={false}
            onCollapse={() => setSidebarCollapsed(true)}
            onAdd={() => setAdding(true)}
            onShortcuts={() => setShortcuts(true)}
            onProject={(p) => setProject(p ?? {})}
            taskDestinations={false}
          />
        </aside>
        <main
          className={`min-w-0 flex-1 px-8 pb-28 pt-6 max-[760px]:px-3 max-[760px]:pt-4 ${sidebarCollapsed ? '' : 'min-[761px]:ml-[var(--sidebar-width)]'}`}
        >
          <div className="mx-auto max-w-[1280px]">
            <div className="mb-4 flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon-sm"
                className="max-[760px]:hidden"
                aria-label={
                  sidebarCollapsed ? 'Open navigation' : 'Close navigation'
                }
                onClick={() => setSidebarCollapsed((s) => !s)}
              >
                <PanelLeftOpen className="size-4" />
              </Button>
              <span className="text-xs text-muted-foreground">ToDo</span>
              <div className="ml-auto">
                <ThemeControl />
              </div>
            </div>
            {children}
          </div>
        </main>
        <MobileNavigation
          hideAdd
          onAdd={() => setAdding(true)}
          onNavigate={navigate}
        />
      </div>
      <TaskEditor
        key={adding ? 'new' : 'closed'}
        open={adding}
        onClose={() => setAdding(false)}
        mobile={mobile}
      />
      <ProjectEditor project={project} onClose={() => setProject(null)} />
      <ShortcutsDialog open={shortcuts} onOpenChange={setShortcuts} />
    </AccountBoundary>
  );
}
