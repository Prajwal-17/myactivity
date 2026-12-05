import { validateApiOrigin } from './api-origin';
import { developmentApiOrigin } from '@myactivity/shared/api/development';
export { validateApiOrigin } from './api-origin';

export const backend = validateApiOrigin(
  process.env.EXPO_PUBLIC_API_URL ??
    (typeof __DEV__ !== 'undefined' && __DEV__
      ? developmentApiOrigin
      : undefined),
);
