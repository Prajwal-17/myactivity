import { journalRead } from '@/src/features/journal/server/api';

export const GET = (request: Request) =>
  journalRead(request, (journal) =>
    journal.getMonth(new URL(request.url).searchParams.get('month') ?? ''),
  );
