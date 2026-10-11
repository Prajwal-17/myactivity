import { journalWrite } from '@/src/features/journal/server/api';

export const POST = (request: Request) =>
  journalWrite(request, (journal, data) => journal.createDayNote(data));
