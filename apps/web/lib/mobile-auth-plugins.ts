import { bearer } from 'better-auth/plugins/bearer';

export function mobileAuthPlugins() {
  return [bearer({ requireSignature: true })];
}
