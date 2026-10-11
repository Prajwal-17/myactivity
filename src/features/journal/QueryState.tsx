import { Button } from '@/src/components/ui/button';
export function JournalQueryState({
  error,
  retry,
}: {
  error?: Error | null;
  retry: () => unknown;
}) {
  return error ? (
    <div role="alert" className="space-y-3 py-12">
      <p className="text-sm">{error.message}</p>
      <Button onClick={() => void retry()}>Retry loading</Button>
    </div>
  ) : (
    <output className="py-12 text-sm text-muted-foreground">
      Opening your journal…
    </output>
  );
}
