export const defaultOrigin = 'https://todo.prajwal.sh';
export const allowedOrigins = [
  defaultOrigin,
  'https://todo.prajwalreddy-dev.workers.dev',
];
export function appOrigin(value = defaultOrigin) {
  const url = new URL(value.trim());
  // Translate saved settings from the old brand without granting old-host access.
  const origin =
    {
      'https://arc.prajwal.sh': allowedOrigins[0],
      'https://arc.prajwalreddy-dev.workers.dev': allowedOrigins[1],
    }[url.origin] || url.origin;
  if (
    !allowedOrigins.includes(origin) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  )
    throw new Error(
      'Choose todo.prajwal.sh or todo.prajwalreddy-dev.workers.dev.',
    );
  return origin;
}
