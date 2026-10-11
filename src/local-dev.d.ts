declare const __LOCAL_DEV__: boolean;
declare namespace Cloudflare {
  interface Env {
    LOCAL_DEV_MODE?: string;
    NODE_ENV?: string;
  }
}
