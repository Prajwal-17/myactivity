import { NativeModules, Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Crypto from 'expo-crypto';
import { isPreviewableImageType } from '@myactivity/shared/domain/constants';
import {
  taskClipboardText,
  type CopyableTask,
} from '@myactivity/shared/domain/task-copy';
import type { ApiClient } from '@myactivity/shared/api';
import {
  OperationLifetime,
  type AccountSession,
} from '@/features/auth/session/account-session';
import { downloadAttachment } from './files';

type ShareTask = CopyableTask & { id: string };

/** Android sends the formatted text and every image as one share intent. */
export async function shareTasksWithImages(
  tasks: ShareTask[],
  api: ApiClient,
  session: AccountSession,
) {
  if (Platform.OS !== 'android' || !NativeModules.TaskShare)
    throw new Error('Sharing tasks with images is unavailable on this device.');
  const scope = new OperationLifetime(session.assertActive);
  const directory = `${FileSystem.cacheDirectory}task-share/${encodeURIComponent(session.userId)}/`;
  const paths: string[] = [];
  try {
    await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
    scope.assertActive();
    for (const task of tasks) {
      const { attachments } = await api.attachments(task.id);
      scope.assertActive();
      for (const attachment of attachments) {
        if (!isPreviewableImageType(attachment.contentType)) continue;
        const source = await downloadAttachment(session, scope, attachment);
        scope.assertActive();
        const name =
          attachment.fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100) ||
          'image';
        const target = `${directory}${Crypto.randomUUID()}-${name}`;
        await FileSystem.copyAsync({ from: source, to: target });
        paths.push(target);
        scope.assertActive();
      }
    }
    await NativeModules.TaskShare.share(taskClipboardText(tasks), paths);
    scope.assertActive();
    // Recipients can read asynchronously after the chooser opens. Account teardown
    // clears this cache; the OS may also evict it.
  } catch (error) {
    await Promise.all(
      paths.map((path) =>
        FileSystem.deleteAsync(path, { idempotent: true }).catch(() => {}),
      ),
    );
    throw error;
  } finally {
    scope.cancel();
  }
}
