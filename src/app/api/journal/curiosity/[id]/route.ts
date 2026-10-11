import {
  journalWrite,
  type JournalIdParams,
} from '@/src/features/journal/server/api';

export const PATCH = (request: Request, { params }: JournalIdParams) =>
  journalWrite(request, async (journal, data) =>
    journal.patchCuriosity((await params).id, data),
  );
