import { MobileNavigation } from '@/src/components/MobileNavigation';
import { useWorkspaceNavigation } from '../workspace/navigation';
import { Link } from '@tanstack/react-router';
import { useStore } from '@/src/store';
import { ArrowLeft, LogOut, UserRound } from '@/src/components/ui/icons';
import { Button } from '@/src/components/ui/button';
import { ThemeControl } from '@/src/components/ThemeControl';

export function AccountPage() {
  const { navigate } = useWorkspaceNavigation();
  const { user, logout, pendingCount } = useStore();
  return (
    <>
      <main className="mx-auto min-h-dvh max-w-[560px] px-5 pb-28 pt-6 sm:px-10">
        <header className="mb-8 flex min-h-10 items-center gap-3">
          <Button
            asChild
            variant="ghost"
            size="icon"
            aria-label="Back to projects"
          >
            <Link to="/projects">
              <ArrowLeft className="size-5" />
            </Link>
          </Button>
          <h1 className="text-[18px] font-semibold leading-6">Account</h1>
        </header>
        <div className="flex items-center gap-3 border-y border-border py-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-md bg-secondary text-muted-foreground">
            <UserRound className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="mb-1 text-xs text-muted-foreground">Signed in as</p>
            <p className="break-all text-sm font-medium">{user?.email}</p>
          </div>
        </div>
        <div className="mb-4 flex items-center justify-between border-b border-border py-3">
          <div>
            <p className="text-sm font-medium">Appearance</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Choose your theme
            </p>
          </div>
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
      <MobileNavigation hideAdd onAdd={() => {}} onNavigate={navigate} />
    </>
  );
}
