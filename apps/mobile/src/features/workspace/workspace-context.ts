import { createContext, useContext } from 'react';
import type { Workspace } from '@myactivity/shared/domain';
import type { WorkspaceChange } from '@myactivity/shared/domain/workspace-sync';

export type Failure = { id: number; message: string; change: WorkspaceChange };
export type WorkspaceValue = Workspace & {
  ready: boolean;
  loading: boolean;
  error: string | null;
  online: boolean;
  pending: number;
  failures: Failure[];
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
