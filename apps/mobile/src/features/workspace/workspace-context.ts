import { createContext, useContext } from 'react';
import type { Workspace } from '@myactivity/shared/domain';
import type { SyncFailure } from '@myactivity/shared/api/local-workspace';

export type Failure = SyncFailure;
export type WorkspaceValue = Workspace & {
  ready: boolean;
  loading: boolean;
  error: string | null;
  online: boolean;
  pending: number;
  failures: Failure[];
  remoteTaskIds: string[];
  hasAttachments: Record<string, boolean>;
  commit: (
    transform: (previous: Workspace) => Workspace,
    movedId?: string,
    restoreId?: string | ReadonlySet<string>,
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
