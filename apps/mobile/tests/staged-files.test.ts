import { beforeEach, expect, test, vi } from 'vitest';
const store = vi.hoisted(() => new Map<string, string>());
vi.mock('@/lib/config', () => ({
  backend: { origin: 'https://example.test' },
}));
vi.mock('expo-crypto', () => ({ randomUUID: () => 'abc-123' }));
vi.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///documents/',
  getInfoAsync: async (path: string) =>
    path === 'file:///picked'
      ? { exists: true, isDirectory: false, size: 4 }
      : {
          exists: [...store.keys()].some((key) => key.startsWith(path)),
          isDirectory: true,
        },
  makeDirectoryAsync: async () => {},
  copyAsync: async ({ to }: { to: string }) => {
    store.set(to, 'data');
  },
  moveAsync: async ({ from, to }: { from: string; to: string }) => {
    store.set(to, store.get(from)!);
    store.delete(from);
  },
  writeAsStringAsync: async (path: string, data: string) => {
    store.set(path, data);
  },
  readAsStringAsync: async (path: string) => store.get(path),
  readDirectoryAsync: async (path: string) =>
    [...store.keys()]
      .filter((key) => key.startsWith(path))
      .map((key) => key.slice(path.length)),
  deleteAsync: async (path: string) => {
    store.delete(path);
  },
}));
import {
  discardStagedFiles,
  listStagedFiles,
  stageFile,
  setStagedFileUploading,
  removeStagedFile,
} from '../src/features/attachments/staged-files';
const account = (userId: string) => ({
  userId,
  assertActive: () => {},
  headers: async () => ({}),
});
beforeEach(() => store.clear());
test('staged bytes remain account scoped and discard removes only the chosen draft', async () => {
  const first = account('first');
  const other = account('other');
  const file = await stageFile(first, 'draft', {
    uri: 'file:///picked',
    name: 'note.txt',
  });
  expect((await listStagedFiles(first)).map((item) => item.id)).toEqual([
    file.id,
  ]);
  expect(await listStagedFiles(other)).toEqual([]);
  await discardStagedFiles(other, 'draft');
  expect(await listStagedFiles(first)).toHaveLength(1);
  setStagedFileUploading(file.id, true);
  await expect(removeStagedFile(first, file)).rejects.toThrow('uploading');
  setStagedFileUploading(file.id, false);
  await discardStagedFiles(first, 'draft');
  expect(await listStagedFiles(first)).toEqual([]);
  expect(store.size).toBe(0);
});
