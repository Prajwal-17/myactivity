'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { AccountBoundary } from './AccountBoundary';
import { useWorkspaceNavigation } from './navigation';
import { MobileNavigation } from '@/src/components/MobileNavigation';
import { ThemeControl } from '@/src/components/ThemeControl';
import {
  CalendarBlank,
  CalendarDays,
  Folder,
  Inbox,
  UserRound,
} from '@/src/components/ui/icons';

export function AuthenticatedShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { navigate } = useWorkspaceNavigation();
  return (
    <AccountBoundary>
      <div className="min-h-dvh min-w-0 pl-[208px] max-[760px]:pl-0">
        <aside className="fixed inset-y-0 left-0 flex w-[208px] flex-col border-r border-sidebar-border bg-sidebar p-4 max-[760px]:hidden">
          <Link href="/week" className="mb-8 px-3 text-lg font-semibold">
            ToDo
          </Link>
          <nav aria-label="Workspace" className="space-y-1">
            {[
              { href: '/calendar', label: 'Calendar', icon: CalendarBlank },
              { href: '/week', label: 'Week tasks', icon: CalendarDays },
              { href: '/someday', label: 'Someday', icon: Inbox },
              { href: '/projects', label: 'Projects', icon: Folder },
            ].map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? 'page' : undefined}
                className={`flex min-h-10 items-center gap-3 rounded-md px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring ${pathname === href ? 'bg-sidebar-accent text-primary-text' : 'text-sidebar-foreground hover:bg-accent'}`}
              >
                <Icon size={18} />
                {label}
              </Link>
            ))}
          </nav>
          <div className="mt-auto flex items-center justify-between border-t border-border pt-4">
            <Link
              href="/account"
              className="flex items-center gap-2 px-2 text-sm"
            >
              <UserRound size={18} />
              Account
            </Link>
            <ThemeControl />
          </div>
        </aside>
        <main className="mx-auto max-w-[1180px] px-8 pb-28 pt-8 max-[760px]:px-3 max-[760px]:pt-5">
          {children}
        </main>
        <MobileNavigation hideAdd onAdd={() => {}} onNavigate={navigate} />
      </div>
    </AccountBoundary>
  );
}
