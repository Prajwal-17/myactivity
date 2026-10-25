import { createContext, useContext } from 'react';
import type {
  Workspace,
  WeeklyNote,
  WritingEntry,
} from '@myactivity/shared/domain';
import type { SyncFailure } from '@myactivity/shared/api/local-workspace';

export type Failure = SyncFailure;
export type WorkspaceValue = Workspace & {
  writing: WritingEntry[];
  writingReady: boolean;
  saveWriting: (
    content: string,
    id?: string,
    date?: string,
    time?: string,
  ) => Promise<WritingEntry>;
  deleteWriting: (id: string) => Promise<void>;
  watchWriting: () => () => void;
  ready: boolean;
  loading: boolean;
  error: string | null;
  online: boolean;
  pending: number;
  failures: Failure[];
  weeks: Record<string, WeeklyNote>;
  remoteTaskIds: string[];
  saveWeek: (
    week: string,
    patch: Partial<Pick<WeeklyNote, 'plan' | 'review'>>,
  ) => Promise<WeeklyNote>;
  refreshWeek: (week: string) => Promise<WeeklyNote>;
  watchWeek: (week: string) => () => void;
  hasAttachments: Record<string, boolean>;
  commit: (
    transform: (previous: Workspace) => Workspace,
    movedId?: string,
  ) => Promise<boolean>;
  retry: (failure: Failure) => Promise<boolean>;
  refresh: () => Promise<void>;
  setAttachmentFlag: (id: string, value: boolean) => void;
};
export const WorkspaceContext = createContext<WorkspaceValue | null>(null);
export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error('WorkspaceProvider is missing');
  return value;
}
