import * as FileSystem from 'expo-file-system/legacy';
import * as Crypto from 'expo-crypto';
import { MAX_ATTACHMENT_SIZE } from '@myactivity/shared/domain/constants';
import { backend } from '@/lib/config';
import type { AccountSession } from '@/features/auth/session/account-session';

export type StagedFile = {
  id: string;
  taskId: string;
  uri: string;
  name: string;
  mimeType?: string;
  size: number;
  error?: string;
};

// Documents survive cache eviction and are never shared between accounts or servers.
const directory = (userId: string) =>
  `${FileSystem.documentDirectory}attachment-queue/${encodeURIComponent(backend.origin)}/${encodeURIComponent(userId)}/`;
const manifest = (userId: string, id: string) =>
  `${directory(userId)}${id}.json`;
const listeners = new Set<() => void>();
const uploading = new Set<string>();
export function isStagedFileUploading(id: string) {
  return uploading.has(id);
}
export function setStagedFileUploading(id: string, value: boolean) {
  if (value) uploading.add(id);
  else uploading.delete(id);
  changed();
}
export function subscribeStagedFiles(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function changed() {
  for (const listener of listeners) listener();
}
async function writeManifest(session: AccountSession, item: StagedFile) {
  const target = manifest(session.userId, item.id);
  const temporary = target + '.tmp';
  try {
    await FileSystem.writeAsStringAsync(temporary, JSON.stringify(item));
    session.assertActive();
    await FileSystem.moveAsync({ from: temporary, to: target });
  } finally {
    await FileSystem.deleteAsync(temporary, { idempotent: true }).catch(
      () => {},
    );
  }
}
export async function listStagedFiles(
  session: AccountSession,
): Promise<StagedFile[]> {
  session.assertActive();
  const dir = directory(session.userId);
  const info = await FileSystem.getInfoAsync(dir);
  session.assertActive();
  if (!info.exists) return [];
  const names = await FileSystem.readDirectoryAsync(dir);
  const items = await Promise.all(
    names
      .filter((name) => name.endsWith('.json'))
      .map(async (name) => {
        try {
          return JSON.parse(
            await FileSystem.readAsStringAsync(dir + name),
          ) as StagedFile;
        } catch {
          return null;
        }
      }),
  );
  session.assertActive();
  return items.filter((item): item is StagedFile => item !== null);
}
export async function stageFile(
  session: AccountSession,
  taskId: string,
  file: { uri: string; name: string; mimeType?: string; size?: number },
) {
  session.assertActive();
  const info = await FileSystem.getInfoAsync(file.uri);
  session.assertActive();
  const size = info.exists && !info.isDirectory ? info.size : file.size;
  if (!size || size > MAX_ATTACHMENT_SIZE)
    throw new Error('Choose a nonempty file up to 30 MB.');
  const id = Crypto.randomUUID();
  const dir = directory(session.userId);
  const uri = `${dir}${id}.file`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  session.assertActive();
  try {
    await FileSystem.copyAsync({ from: file.uri, to: uri });
    session.assertActive();
    const item: StagedFile = {
      id,
      taskId,
      uri,
      name: file.name,
      mimeType: file.mimeType,
      size,
    };
    await writeManifest(session, item);
    session.assertActive();
    changed();
    return item;
  } catch (error) {
    await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
    await FileSystem.deleteAsync(manifest(session.userId, id), {
      idempotent: true,
    }).catch(() => {});
    throw error;
  }
}
export async function updateStagedFile(
  session: AccountSession,
  item: StagedFile,
) {
  session.assertActive();
  await writeManifest(session, item);
  session.assertActive();
  changed();
}
export async function removeStagedFile(
  session: AccountSession,
  item: StagedFile,
  completed = false,
) {
  if (!completed && uploading.has(item.id))
    throw new Error('This file is uploading. Please wait.');
  session.assertActive();
  // Remove the manifest first so a crash never queues a file whose bytes were deleted.
  await FileSystem.deleteAsync(manifest(session.userId, item.id), {
    idempotent: true,
  });
  await FileSystem.deleteAsync(item.uri, { idempotent: true });
  session.assertActive();
  changed();
}

/** Discard only files for an uncommitted composer, after its dismissal is confirmed. */
export async function discardStagedFiles(
  session: AccountSession,
  taskId: string,
) {
  const files = await listStagedFiles(session);
  for (const file of files)
    if (file.taskId === taskId) await removeStagedFile(session, file);
}
