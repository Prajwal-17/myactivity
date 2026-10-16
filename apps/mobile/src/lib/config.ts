import { validateApiOrigin } from './api-origin';
export { validateApiOrigin } from './api-origin';

export const backend = validateApiOrigin(process.env.EXPO_PUBLIC_API_URL);
