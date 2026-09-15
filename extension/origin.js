export const defaultOrigin = 'https://arc.prajwal.sh';
export const allowedOrigins = [
  defaultOrigin,
  'https://arc.prajwalreddy-dev.workers.dev',
];
export function appOrigin(value = defaultOrigin) {
  const url = new URL(value.trim());
  if (
    !allowedOrigins.includes(url.origin) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  )
    throw new Error(
      'Choose arc.prajwal.sh or arc.prajwalreddy-dev.workers.dev.',
    );
  return url.origin;
}
