import type { Identity } from './request';

type FeatureContext = {
  env: Cloudflare.Env;
  user: Identity;
  params: { id: string; projectId?: string };
  body?: Record<string, unknown>;
};

export type FeatureHandler = (context: FeatureContext) => Promise<Response>;
export type FileHandler = (
  context: FeatureContext & { request: Request },
) => Promise<Response>;
