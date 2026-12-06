import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { backend } from '@/lib/config';
import type {
  AccountSession,
  OperationLifetime,
} from '@/features/auth/session/account-session';
import { MAX_ATTACHMENT_SIZE } from '@myactivity/shared/domain/constants';
import type { Attachment } from '@myactivity/shared/domain';

export const accountFileDirectory = (userId: string) =>
  `${FileSystem.cacheDirectory}myactivity-${encodeURIComponent(userId)}/`;
export async function clearAccountFiles(userId: string) {
  await Promise.all([
    FileSystem.deleteAsync(accountFileDirectory(userId), { idempotent: true }),
    FileSystem.deleteAsync(
      `${FileSystem.cacheDirectory}task-share/${encodeURIComponent(userId)}/`,
      { idempotent: true },
    ),
  ]);
}
export async function removePickedFile(uri: string) {
  await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
}

export async function downloadAttachment(
  session: AccountSession,
  scope: OperationLifetime,
  attachment: Attachment,
) {
  scope.assertActive();
  const directory = accountFileDirectory(session.userId);
  const name =
    attachment.fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100) ||
    'attachment';
  const uri = `${directory}${attachment.id}-${name}`;
  let unregister = () => {};
  try {
    await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
    scope.assertActive();
    const headers = await session.headers();
    scope.assertActive();
    const download = FileSystem.createDownloadResumable(
      `${backend.origin}/api/attachments/${encodeURIComponent(attachment.id)}/download`,
      uri,
      { headers, sessionType: FileSystem.FileSystemSessionType.FOREGROUND },
    );
    unregister = scope.register(() => {
      void download.cancelAsync().catch(() => {});
    });
    const response = await download.downloadAsync();
    scope.assertActive();
    if (response?.status !== 200)
      throw new Error(
        response?.status === 401
          ? 'Your session expired. Sign in again.'
          : 'Could not download this file. Please retry.',
      );
    return uri;
  } catch (error) {
    await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
    throw error;
  } finally {
    unregister();
    if (!scope.isActive())
      await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
  }
}
export async function shareAttachment(
  scope: OperationLifetime,
  uri: string,
  contentType: string,
) {
  scope.assertActive();
  const available = await Sharing.isAvailableAsync();
  scope.assertActive();
  if (!available)
    throw new Error('File sharing is unavailable on this device.');
  await Sharing.shareAsync(uri, { mimeType: contentType });
  scope.assertActive();
}
export async function uploadAttachment(
  session: AccountSession,
  scope: OperationLifetime,
  taskId: string,
  file: { uri: string; name: string; mimeType?: string; size?: number },
  progress: (percent: number) => void,
  uploadId?: string,
) {
  scope.assertActive();
  if (!file.size || file.size > MAX_ATTACHMENT_SIZE)
    throw new Error('Choose a nonempty file up to 30 MB.');
  const headers = await session.headers();
  scope.assertActive();
  const upload = FileSystem.createUploadTask(
    `${backend.origin}/api/tasks/${encodeURIComponent(taskId)}/attachments?filename=${encodeURIComponent(file.name)}${uploadId ? `&uploadId=${encodeURIComponent(uploadId)}` : ''}`,
    file.uri,
    {
      httpMethod: 'POST',
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
      headers: {
        ...headers,
        'Content-Type': file.mimeType ?? 'application/octet-stream',
      },
      sessionType: FileSystem.FileSystemSessionType.FOREGROUND,
    },
    (event) => {
      if (scope.isActive())
        progress(
          Math.round(
            (100 * event.totalBytesSent) /
              Math.max(1, event.totalBytesExpectedToSend),
          ),
        );
    },
  );
  const unregister = scope.register(() => {
    void upload.cancelAsync().catch(() => {});
  });
  try {
    const response = await upload.uploadAsync();
    scope.assertActive();
    if (!response || response.status < 200 || response.status > 299) {
      let message = 'Could not upload the file. Please retry.';
      try {
        const data = JSON.parse(response?.body ?? '{}');
        if (data.error) message = String(data.error);
      } catch {
        /* Preserve the actionable fallback. */
      }
      throw new Error(message);
    }
  } finally {
    unregister();
  }
}
