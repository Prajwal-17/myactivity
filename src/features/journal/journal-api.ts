import { queryClient, request } from '@/src/lib/query';
import { queueJournalSave } from './journal-session';
import type { JournalRepository } from './server/repository';
export type JournalMonthData = Awaited<
  ReturnType<JournalRepository['getMonth']>
>;
export type JournalReviewData = Awaited<
  ReturnType<JournalRepository['getReviews']>
>;

export const journalRead = <T>(path: string, signal?: AbortSignal) =>
  request<T>('/journal' + path, { signal });
export function journalSave<T>(
  owner: string,
  resource: string,
  path: string,
  method: 'POST' | 'PATCH' | 'PUT',
  data: object,
) {
  return queueJournalSave(
    owner,
    resource,
    data,
    async (operationId, signal) => {
      try {
        const result = await request<T>('/journal' + path, {
          method,
          signal,
          body: JSON.stringify({ ...data, operationId }),
        });
        await queryClient.invalidateQueries({ queryKey: ['journal', owner] });
        return result;
      } catch (error) {
        if (
          error instanceof Error &&
          (error as Error & { status?: number }).status === 409
        )
          await queryClient.invalidateQueries({ queryKey: ['journal', owner] });
        throw error;
      }
    },
  );
}
