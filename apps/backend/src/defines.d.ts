declare const __LOCAL_DEV__: boolean;
declare const __DEV_CLIENT_ORIGINS__: readonly string[];

declare namespace Cloudflare {
  interface Env {
    LOCAL_DEV_MODE?: string;
    NODE_ENV?: string;
  }
}
