'use client';
import { useState, type ReactNode } from 'react';
import { Button } from '@/src/components/ui/button';
export function JournalAction({
  children,
  action,
  disabled = false,
}: {
  children: ReactNode;
  action: () => Promise<unknown>;
  disabled?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function run() {
    setPending(true);
    setError('');
    try {
      await action();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not save.');
    } finally {
      setPending(false);
    }
  }
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button
        variant="ghost"
        size="sm"
        disabled={pending || disabled}
        onClick={() => void run()}
      >
        {pending ? 'Saving…' : error ? 'Retry' : children}
      </Button>
      {error && (
        <span
          role="alert"
          className="max-w-64 text-xs text-destructive-foreground"
        >
          {error}
        </span>
      )}
    </span>
  );
}
