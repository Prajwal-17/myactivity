import {
  journalWrite,
  type JournalMonthParams,
} from '@/src/features/journal/server/api';

export const PATCH = (request: Request, { params }: JournalMonthParams) =>
  journalWrite(request, async (journal, data) =>
    journal.patchMonth((await params).month, data),
  );
