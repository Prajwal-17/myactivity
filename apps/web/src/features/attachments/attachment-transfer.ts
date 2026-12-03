import type { Attachment } from '@myactivity/shared/domain';
import { MAX_ATTACHMENT_SIZE } from '@myactivity/shared/domain/constants';
import { request } from '@/src/lib/query';
import { getLocalWorkspace, useStore } from '@/src/store';
import { contentType, previewUrl } from './files';

export function taskAttachmentsPath(taskId: string) {
  return '/tasks/' + encodeURIComponent(taskId) + '/attachments';
}

export async function taskFiles(taskId: string, signal?: AbortSignal) {
  const { attachments } = await request<{ attachments: Attachment[] }>(
    taskAttachmentsPath(taskId),
    { signal },
  );
  return attachments;
}

export async function readTaskFile(
  attachment: Attachment,
  account: string,
  signal?: AbortSignal,
) {
  if (useStore.getState().user?.id !== account)
    throw new Error('The account changed. This operation was stopped.');
  const response = await fetch(previewUrl(attachment.id), {
    headers: { 'X-MyActivity-Account': account },
    redirect: 'error',
    signal,
  });
  if (!response.ok)
    throw new Error('Could not read ' + attachment.fileName + '.');
  return response.blob();
}

export async function uploadTaskAttachment(taskId: string, file: File) {
  if (!file.size) throw new Error('This file is empty.');
  if (file.size > MAX_ATTACHMENT_SIZE)
    throw new Error('This file exceeds the 30 MB limit.');
  const workspace = getLocalWorkspace();
  const { attachment } = await request<{ attachment: Attachment }>(
    taskAttachmentsPath(taskId) + '?filename=' + encodeURIComponent(file.name),
    {
      method: 'POST',
      headers: { 'Content-Type': contentType(file) },
      body: file,
    },
  );
  void workspace.setAttachmentFlag(taskId, true).catch(() => {});
  return attachment;
}

export function waitForTaskSync(taskId: string, account: string | undefined) {
  return new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      finish(new Error('The task is still syncing. Try saving again.'));
    }, 10000);
    const unsubscribe = useStore.subscribe(check);

    function finish(error?: Error) {
      clearTimeout(timeout);
      unsubscribe();
      if (error) reject(error);
      else resolve();
    }

    function check() {
      const state = useStore.getState();
      if (!account || state.user?.id !== account || !state.online)
        finish(new Error('Connect to your workspace and try saving again.'));
      else if (state.remoteTaskIds.includes(taskId)) finish();
    }

    check();
  });
}
