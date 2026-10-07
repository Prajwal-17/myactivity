'use client';
import type { ReactNode } from 'react';
import { useStore } from '@/src/store';
import { AppLoading } from '@/src/components/AppLoading';
import { Auth } from '@/src/components/Auth';
import { Button } from '@/src/components/ui/button';

export function AccountBoundary({ children }: { children: ReactNode }) {
  const { mode, bootError, boot } = useStore();
  if (mode === 'loading') return <AppLoading />;
  if (mode === 'auth') return <Auth />;
  if (mode === 'error')
    return (
      <main className="mx-auto max-w-lg px-5 py-12" role="alert">
        <p className="mb-4">{bootError}</p>
        <Button onClick={() => void boot()}>Try again</Button>
      </main>
    );
  return children;
}
