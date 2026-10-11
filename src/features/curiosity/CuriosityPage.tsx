'use client';
import Link from 'next/link';
import { useStore } from '@/src/store';
import { WorkspaceShell } from '../workspace/WorkspaceShell';
import { AccountBoundary } from '../workspace/AccountBoundary';
import { CuriosityList } from './CuriosityList';

export function CuriosityPage() {
  const owner = useStore((s) => s.user?.id);
  return (
    <AccountBoundary>
      <WorkspaceShell>
        <div key={owner} className="mx-auto max-w-[680px]">
          <header className="mb-8 flex items-center justify-between gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">Curiosity</h1>
            <Link
              href="/calendar"
              className="rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
            >
              Calendar
            </Link>
          </header>
          <CuriosityList />
        </div>
      </WorkspaceShell>
    </AccountBoundary>
  );
}
