export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function request(origin, path, options = {}) {
  const headers = new Headers(options.headers);
  if (typeof options.body === 'string' && !headers.has('Content-Type'))
    headers.set('Content-Type', 'application/json');

  let response;
  try {
    response = await fetch(origin + '/api' + path, {
      ...options,
      headers,
      credentials: 'include',
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(
      'ToDo could not be reached. Check your connection or address.',
      0,
    );
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data
        ? String(data.error || '')
        : '';
    throw new ApiError(
      message || 'ToDo could not complete that request.',
      response.status,
    );
  }
  return data;
}

export async function loadWorkspace(origin) {
  const [session, projects, tasks] = await Promise.all([
    request(origin, '/me'),
    request(origin, '/projects'),
    request(origin, '/tasks'),
  ]);
  return {
    user: session.user,
    projects: projects.projects || [],
    tasks: tasks.tasks || [],
  };
}

export function taskPayload({ title, projectId, date, position }) {
  return {
    id: crypto.randomUUID(),
    title: title.trim(),
    notes: '',
    projectId: projectId || null,
    parentId: null,
    date: date || null,
    time: null,
    completedAt: null,
    position,
  };
}
