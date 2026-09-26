export const defaultOrigin = 'https://todo.prajwal.sh';

export const allowedOrigins = [
  defaultOrigin,
  'https://todo.prajwalreddy-dev.workers.dev',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

export function appOrigin(value = defaultOrigin) {
  let url;
  try {
    url = new URL(String(value).trim());
  } catch {
    throw new Error('Choose a configured ToDo address.');
  }

  if (
    !allowedOrigins.includes(url.origin) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  )
    throw new Error(
      'Choose todo.prajwal.sh, the worker address, or a local ToDo server.',
    );

  return url.origin;
}

export async function storedOrigin() {
  const { origin } = await chrome.storage.local.get('origin');
  try {
    return appOrigin(origin || defaultOrigin);
  } catch {
    return defaultOrigin;
  }
}
