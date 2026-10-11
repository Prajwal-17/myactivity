import {
  journalRead,
  type JournalWeekParams,
} from '@/src/features/journal/server/api';

export const GET = (request: Request, { params }: JournalWeekParams) =>
  journalRead(request, async (journal) =>
    journal.getWeek((await params).weekStart),
  );
