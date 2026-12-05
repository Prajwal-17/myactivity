import { MobileNavigation } from '@/src/components/MobileNavigation';
import { Button } from '@/src/components/ui/button';
import {
  ArrowLeft,
  Keyboard,
  LogOut,
  Monitor,
  Moon,
  Sun,
  UserRound,
} from '@/src/components/ui/icons';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/ui/select';
import { useTheme } from '@/src/lib/theme';
import { useStore } from '@/src/store';
import { Link, useSearchParams } from 'react-router';
import { useWorkspaceNavigation } from '../workspace/navigation';
import { defaultWorkspacePath } from '../workspace/routes';
import { ShortcutReference } from '../workspace/ShortcutReference';
import { WorkspaceActionBar } from '../workspace/WorkspaceActions';

const sections = [
  { id: 'account', label: 'Account', title: 'Account', icon: UserRound },
  { id: 'appearance', label: 'Appearance', title: 'Appearance', icon: Monitor },
  {
    id: 'shortcuts',
    label: 'Shortcuts',
    title: 'Keyboard shortcuts',
    icon: Keyboard,
  },
] as const;

const pageWidth = 'mx-auto max-w-[82rem] px-4 sm:px-7 lg:px-10';
const settingsGroup =
  'rounded-(--ui-radius-panel) border border-border bg-(--workspace-composer-background)';

export function AccountPage() {
  const { navigate } = useWorkspaceNavigation();
  const [search] = useSearchParams();
  const current =
    sections.find(({ id }) => id === search.get('section')) ?? sections[0];

  return (
    <div className="workspace-frame min-h-dvh bg-(--workspace-editing-background)">
      <header className="border-b border-border bg-sidebar">
        <div
          className={`${pageWidth} flex min-h-15 items-center justify-between gap-3 py-2`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/icon-192.png"
              alt=""
              width={28}
              height={28}
              className="shrink-0"
            />
            <span className="text-sm font-semibold tracking-tight">
              MyActivity
            </span>
          </div>
          <Button
            asChild
            variant="ghost"
            className="h-11 gap-2 text-muted-foreground hover:text-foreground"
          >
            <Link to={defaultWorkspacePath}>
              <ArrowLeft aria-hidden="true" className="size-4" />
              Back to Today
            </Link>
          </Button>
        </div>
      </header>
      <main className={`${pageWidth} pt-7 pb-28 sm:pt-9`}>
        <h1 className="mb-5 text-2xl font-semibold tracking-tight desktop:mb-8 desktop:text-[1.75rem]">
          Settings
        </h1>
        <div className="grid min-w-0 gap-6 desktop:grid-cols-[13rem_minmax(0,1fr)] desktop:items-start desktop:gap-9">
          <nav
            aria-label="Settings"
            className="grid grid-cols-3 gap-1 desktop:sticky desktop:top-6 desktop:grid-cols-1 desktop:gap-1.5"
          >
            {sections.map(({ id, label, icon: Icon }) => (
              <Button
                key={id}
                asChild
                variant="ghost"
                className="h-14 min-w-0 flex-col gap-1 border-b-2 border-transparent px-1 text-[13px] text-muted-foreground transition-none hover:text-foreground aria-[current=page]:border-b-project-blue aria-[current=page]:bg-sidebar-accent aria-[current=page]:text-foreground desktop:h-11 desktop:flex-row desktop:justify-start desktop:gap-3 desktop:border-s-2 desktop:border-b-0 desktop:px-3 desktop:text-sm desktop:aria-[current=page]:border-s-project-blue"
              >
                <Link
                  to={{ search: id === 'account' ? '' : '?section=' + id }}
                  aria-current={current.id === id ? 'page' : undefined}
                >
                  <Icon
                    aria-hidden="true"
                    className="size-4 desktop:size-[18px]"
                  />
                  {label}
                </Link>
              </Button>
            ))}
          </nav>
          <section aria-labelledby="settings-section-title" className="min-w-0">
            <h2
              id="settings-section-title"
              className="mb-5 border-b border-border pb-3 text-xl font-semibold tracking-tight desktop:pb-4"
            >
              {current.title}
            </h2>
            {current.id === 'account' && <AccountSettings />}
            {current.id === 'appearance' && <AppearanceSettings />}
            {current.id === 'shortcuts' && (
              <ShortcutReference
                className="gap-4 lg:grid-cols-2"
                groupClassName={`${settingsGroup} px-4 py-3 sm:px-5 sm:py-4`}
              />
            )}
          </section>
        </div>
      </main>
      <WorkspaceActionBar />
      <MobileNavigation onNavigate={navigate} />
    </div>
  );
}

function AccountSettings() {
  const email = useStore((state) => state.user?.email);
  const logout = useStore((state) => state.logout);
  const pendingCount = useStore((state) => state.pendingCount);

  return (
    <div className={`${settingsGroup} divide-y divide-border`}>
      <div className="flex items-center gap-3.5 px-4 py-4 sm:px-5">
        <div
          aria-hidden="true"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-sidebar-accent text-sm font-semibold"
        >
          {email?.charAt(0).toUpperCase() || <UserRound className="size-5" />}
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-medium">Signed in as</h3>
          <p className="mt-1 text-sm text-muted-foreground wrap-anywhere">
            {email}
          </p>
        </div>
      </div>
      <div className="flex min-h-18 flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h3 className="text-sm font-medium">Session</h3>
          {pendingCount > 0 && (
            <output className="mt-1 block text-sm text-muted-foreground">
              Saving your changes before you sign out…
            </output>
          )}
        </div>
        <Button
          variant="outline"
          disabled={pendingCount > 0}
          onClick={() => void logout()}
          className="h-11 gap-2 px-3 text-destructive-foreground desktop:h-9"
        >
          <LogOut aria-hidden="true" className="size-4" />
          Sign out
        </Button>
      </div>
    </div>
  );
}

function AppearanceSettings() {
  const { preference, setPreference } = useTheme();

  return (
    <div
      className={`${settingsGroup} grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_14rem] sm:items-center sm:px-5`}
    >
      <div>
        <label htmlFor="settings-theme" className="text-sm font-medium">
          Theme
        </label>
        <p
          id="settings-theme-description"
          className="mt-1 text-sm text-muted-foreground"
        >
          Applies to this browser.
        </p>
      </div>
      <Select
        value={preference}
        onValueChange={(value) => {
          if (value === 'light' || value === 'dark') setPreference(value);
        }}
      >
        <SelectTrigger
          id="settings-theme"
          aria-describedby="settings-theme-description"
          className="w-full bg-background data-[size=default]:h-11 desktop:data-[size=default]:h-10"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper" sideOffset={6}>
          <SelectItem value="light">
            <Sun aria-hidden="true" /> Light
          </SelectItem>
          <SelectItem value="dark">
            <Moon aria-hidden="true" /> Dark
          </SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
