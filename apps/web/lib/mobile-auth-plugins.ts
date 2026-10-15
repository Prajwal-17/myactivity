import { bearer } from 'better-auth/plugins/bearer';
import { oneTimeToken } from 'better-auth/plugins/one-time-token';

export function mobileAuthPlugins() {
  return [
    bearer({ requireSignature: true }),
    oneTimeToken({
      disableClientRequest: true,
      expiresIn: 2,
      storeToken: 'hashed',
    }),
  ];
}
