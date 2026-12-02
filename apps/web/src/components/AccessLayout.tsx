import type { ReactNode } from 'react';
import { cn } from '@/src/lib/utils';
import { Logo } from './Logo';

export function AccessLayout({
  title,
  description,
  testId,
  children,
  prominent = false,
}: {
  title: string;
  description?: string;
  testId?: string;
  children: ReactNode;
  prominent?: boolean;
}) {
  return (
    <main
      className="grid min-h-dvh place-items-center px-6 py-8"
      data-testid={testId}
    >
      <div className="grid w-full max-w-[22rem] gap-6">
        <div>
          <Logo small />
        </div>
        <div className="grid gap-2">
          <h1
            className={cn(
              'text-2xl leading-tight font-semibold tracking-[-0.035em]',
              prominent &&
                'text-[2rem] leading-[1.12] text-balance sm:text-4xl',
            )}
          >
            {title}
          </h1>
          {description && (
            <p className="text-sm leading-5 text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        {children}
      </div>
    </main>
  );
}
