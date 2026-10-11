'use client';
import { useQuery } from '@tanstack/react-query';
import { useStore } from '@/src/store';
import { useSyncExternalStore } from 'react';
import type { CuriosityItem, JournalWeekData } from './domain';
import {
  journalRead,
  type JournalMonthData,
  type JournalReviewData,
} from './journal-api';
import { journalSnapshot, journalSubscribe } from './journal-session';

const serverStatus = { pending: 0, dirty: 0 };
export const useJournalStatus = () =>
  useSyncExternalStore(journalSubscribe, journalSnapshot, () => serverStatus);
export const useJournalOwner = () =>
  useStore((state) => (state.mode === 'account' ? (state.user?.id ?? '') : ''));
export function useJournalWeek(start: string) {
  const owner = useJournalOwner();
  return useQuery({
    queryKey: ['journal', owner, 'week', start],
    enabled: !!owner,
    queryFn: ({ signal }) =>
      journalRead<JournalWeekData>('/weeks/' + start, signal),
  });
}
export function useJournalMonth(month: string) {
  const owner = useJournalOwner();
  return useQuery({
    queryKey: ['journal', owner, 'month', month],
    enabled: !!owner,
    queryFn: ({ signal }) =>
      journalRead<JournalMonthData>('/month?month=' + month, signal),
  });
}
export function useJournalReviews(type: 'week' | 'month', start: string) {
  const owner = useJournalOwner();
  return useQuery({
    queryKey: ['journal', owner, 'review', type, start],
    enabled: !!owner,
    queryFn: ({ signal }) =>
      journalRead<JournalReviewData>(
        `/reviews?type=${type}&start=${start}`,
        signal,
      ),
  });
}
export function useCuriosity(archived = false) {
  const owner = useJournalOwner();
  return useQuery({
    queryKey: ['journal', owner, 'curiosity', archived],
    enabled: !!owner,
    queryFn: ({ signal }) =>
      journalRead<CuriosityItem[]>('/curiosity?archived=' + archived, signal),
  });
}
