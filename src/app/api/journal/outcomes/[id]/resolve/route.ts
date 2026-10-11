import {
  journalWrite,
  type JournalIdParams,
} from '@/src/features/journal/server/api';

export const POST = (request: Request, { params }: JournalIdParams) =>
  journalWrite(request, async (journal, data) =>
    journal.resolveOutcome((await params).id, data),
  );
