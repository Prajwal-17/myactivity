import { SpinnerGap } from '@/src/components/ui/icons';
import { Logo } from './Logo';

export function SessionLoading({ workspace = false }: { workspace?: boolean }) {
  return (
    <main
      className="flex min-h-dvh flex-col items-center justify-center gap-7 bg-background px-6 py-12"
      data-testid={workspace ? 'workspace-loading' : 'session-loading'}
      aria-busy="true"
    >
      <Logo />
      <output className="flex items-center gap-2 text-sm text-muted-foreground">
        <SpinnerGap
          className="size-4 motion-safe:animate-spin"
          aria-hidden="true"
        />
        {workspace ? 'Loading your workspace…' : 'Checking your session…'}
      </output>
    </main>
  );
}
