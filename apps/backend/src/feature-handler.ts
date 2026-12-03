import type { Identity } from './request';
import type { WorkspaceCommand } from '@myactivity/shared/api/workspace-protocol';

type FeatureContext = {
  env: Cloudflare.Env;
  user: Identity;
  params: WorkspaceCommand['params'] & { id: string };
  body?: Record<string, unknown>;
};

export type FeatureHandler = (context: FeatureContext) => Promise<Response>;
export type FileHandler = (
  context: FeatureContext & { request: Request },
) => Promise<Response>;
