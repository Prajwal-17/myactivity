import { request } from './query';
import { persistWorkspaceChange as persist } from '@myactivity/shared/api/persistence';
import type {
  WorkspaceChange,
  SyncWriter,
} from '@myactivity/shared/domain/workspace-sync';
export const persistWorkspaceChange = (
  change: WorkspaceChange,
  saved: Parameters<SyncWriter>[1],
  send: (path: string, options: RequestInit) => Promise<unknown> = request,
) => persist(change, saved, send);
