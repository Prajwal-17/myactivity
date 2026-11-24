import type { WorkspaceOperation } from '@myactivity/shared/api/workspace-protocol';
import type { FeatureHandler } from '@/src/feature-handler';
import { attachmentDelete, attachmentList } from '../attachments/handlers';
import * as projects from '../projects/handlers';
import * as tasks from '../tasks/handlers';
import * as weeks from '../weeks/handlers';
import * as writing from '../writing/handlers';

export const workspaceHandlers = {
  ...projects,
  ...tasks,
  ...weeks,
  ...writing,
  attachmentList,
  attachmentDelete,
} satisfies Record<WorkspaceOperation, FeatureHandler>;
