import { journalRead, journalWrite } from '@/src/features/journal/server/api';

export const GET = (request: Request) =>
  journalRead(request, (journal) =>
    journal.listCuriosity(
      new URL(request.url).searchParams.get('archived') === 'true',
    ),
  );
export const POST = (request: Request) =>
  journalWrite(request, (journal, data) => journal.createCuriosity(data));
