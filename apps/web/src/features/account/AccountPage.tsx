import { useStore } from '@/src/store';
import { Check, LogOut, Settings2 } from '@/src/components/ui/icons';
import { Button } from '@/src/components/ui/button';
import { useTheme, type ThemePreference } from '@/src/lib/theme';

const appearance: { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

export function AccountPage() {
  const { user, logout, pendingCount, failures } = useStore();
  const { preference, setPreference } = useTheme();
  return (
    <main className="mx-auto max-w-[560px] px-4 py-6 sm:px-8">
      <h1 className="mb-6 flex items-center gap-2 text-2xl font-semibold tracking-tight">
        <Settings2 className="size-5 text-muted-foreground" /> Settings
      </h1>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Appearance</legend>
        <div className="flex flex-col gap-2 min-[360px]:flex-row">
          {appearance.map(({ value, label }) => (
            <label
              key={value}
              className="relative flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 text-sm has-checked:bg-accent has-focus-visible:outline-2 has-focus-visible:outline-ring min-[1100px]:min-h-9"
            >
              <input
                type="radio"
                name="appearance"
                value={value}
                checked={preference === value}
                onChange={() => setPreference(value)}
                className="sr-only"
              />
              <Check
                size={14}
                className={
                  preference === value ? 'text-primary-text' : 'invisible'
                }
                aria-hidden="true"
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <section className="mt-6 border-t border-border pt-6">
        <h2 className="text-sm text-muted-foreground">Signed in as</h2>
        <p className="mt-1 break-all text-sm font-medium">{user?.email}</p>
        <Button
          variant="ghost"
          disabled={pendingCount > 0 || failures.length > 0}
          onClick={() => void logout()}
          className="mt-3 min-h-11 justify-start gap-2 text-destructive-foreground"
        >
          <LogOut size={16} /> Sign out
        </Button>
        {pendingCount > 0 && (
          <output className="mt-2 block text-xs text-muted-foreground">
            Your pending changes need to sync before sign out.
          </output>
        )}
        {failures.length > 0 && (
          <output className="mt-2 block text-xs text-muted-foreground">
            Review your unsynced changes before signing out.
          </output>
        )}
      </section>
    </main>
  );
}
