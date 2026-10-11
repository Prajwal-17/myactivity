import {
  journalWrite,
  type JournalWeekParams,
} from '@/src/features/journal/server/api';

export const PUT = (request: Request, { params }: JournalWeekParams) =>
  journalWrite(request, async (journal, data) =>
    journal.saveIntentions((await params).weekStart, data),
  );
