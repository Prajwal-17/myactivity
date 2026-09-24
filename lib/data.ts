import { prepareOperation } from './core/engine';
import type { Change, Command, Snapshot, TaskImage } from './core/types';

type MutationResponse = {
  snapshot?: Snapshot;
  conflict?: boolean;
  error?: string;
};

async function responseError(response: Response, fallback: string) {
  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
  };
  return new Error(payload.error || fallback);
}

export async function loadSnapshot(): Promise<Snapshot> {
  const response = await fetch('/api/v2/snapshot', { cache: 'no-store' });
  if (!response.ok)
    throw await responseError(
      response,
      'Could not load your tasks. Refresh to try again.',
    );
  return response.json() as Promise<Snapshot>;
}

export async function saveCommand(
  snapshot: Snapshot,
  command: Command,
): Promise<{ snapshot: Snapshot; inverse: Change[] }> {
  const prepared = prepareOperation(snapshot, command);
  const response = await fetch('/api/v2/mutations', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-ToDo-Version': '2',
    },
    body: JSON.stringify(prepared.operation),
  });
  const payload = (await response.json().catch(() => ({}))) as MutationResponse;
  if (response.status === 409)
    throw new Error(
      'This task changed elsewhere. Refresh to load the latest version.',
    );
  if (!response.ok || !payload.snapshot)
    throw new Error(payload.error || 'Could not save your change. Try again.');
  return { snapshot: payload.snapshot, inverse: prepared.inverse };
}

export async function imageBlob(id: string) {
  const response = await fetch(`/api/v2/images/${encodeURIComponent(id)}`, {
    cache: 'no-store',
  });
  if (!response.ok)
    throw await responseError(response, 'Image is unavailable.');
  return response.blob();
}

export async function uploadImage(image: TaskImage, blob: Blob) {
  const response = await fetch(
    `/api/v2/images/${encodeURIComponent(image.id)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': blob.type },
      body: blob,
    },
  );
  if (!response.ok)
    throw await responseError(
      response,
      'Could not upload this image. Try again.',
    );
}
