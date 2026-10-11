import { journalRead, journalWrite } from '@/src/features/journal/server/api';

export const GET = (request: Request) =>
  journalRead(request, (journal) => {
    const query = new URL(request.url).searchParams;
    return journal.getReviews(
      query.get('type') ?? '',
      query.get('start') ?? '',
    );
  });
export const POST = (request: Request) =>
  journalWrite(request, (journal, data) => journal.saveReview(data));
