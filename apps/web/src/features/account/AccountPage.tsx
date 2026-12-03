import { MobileNavigation } from '@/src/components/MobileNavigation';
import { useWorkspaceNavigation } from '../workspace/navigation';
import { defaultWorkspacePath } from '../workspace/routes';
import { WorkspaceActionBar } from '../workspace/WorkspaceActions';
import { Link } from 'react-router';
import { useStore } from '@/src/store';
import { ArrowLeft, LogOut, UserRound } from '@/src/components/ui/icons';
import { Button } from '@/src/components/ui/button';
import { ThemeControl } from '@/src/components/ThemeControl';

export function AccountPage() {
  const { navigate } = useWorkspaceNavigation();
  const { user, logout, pendingCount } = useStore();
  return (
    <div className="workspace-frame">
      <main className="mx-auto min-h-dvh max-w-[560px] px-5 pb-28 pt-6 sm:px-10">
        <header className="mb-10 flex items-center gap-3">
          <Button
            asChild
            variant="ghost"
            size="icon"
            aria-label="Back to Today"
          >
            <Link to={defaultWorkspacePath}>
              <ArrowLeft className="size-5" />
            </Link>
          </Button>
          <h1 className="text-xl font-semibold tracking-tight">Account</h1>
        </header>
        <div className="mb-8 flex items-start gap-3">
          <UserRound className="size-8 shrink-0 text-muted-foreground" />
          <div className="min-w-0">
            <p className="mb-1 text-xs text-muted-foreground">Signed in as</p>
            <p className="break-all text-sm font-medium">{user?.email}</p>
          </div>
        </div>
        <div className="mb-5 flex items-center justify-between border-y border-border py-3">
          <span className="text-sm">Appearance</span>
          <ThemeControl />
        </div>
        <Button
          variant="ghost"
          disabled={pendingCount > 0}
          onClick={() => void logout()}
          className="h-11 w-full justify-start gap-3 text-destructive-foreground"
        >
          <LogOut className="size-4" />
          Sign out
        </Button>
        {pendingCount > 0 && (
          <output className="mt-2 block text-xs text-muted-foreground">
            Saving your changes before you sign out…
          </output>
        )}
      </main>
      <WorkspaceActionBar />
      <MobileNavigation onNavigate={navigate} />
    </div>
  );
}
