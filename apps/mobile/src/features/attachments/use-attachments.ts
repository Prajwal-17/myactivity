import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useConfirm } from '@/providers/ConfirmDialogProvider';
import * as Clipboard from 'expo-clipboard';
import * as FileSystem from 'expo-file-system/legacy';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { resourceQueries } from '@myactivity/shared/api';
import type { Attachment } from '@myactivity/shared/domain';
import { isPreviewableImageType } from '@myactivity/shared/domain/constants';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { downloadAttachment, shareAttachment } from './files';
import { OperationLifetime } from '@/features/auth/session/account-session';

export function useAttachments(taskId: string) {
  const { api, user, session } = useAuth();
  const confirm = useConfirm();
  const workspace = useWorkspace();
  const client = useQueryClient();
  const options = resourceQueries(api, user!.id).attachments(taskId);
  const synced = workspace.remoteTaskIds.includes(taskId);
  const query = useQuery({ ...options, enabled: synced && workspace.online });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [image, setImage] = useState<Attachment | null>(null);
  const active = useRef<OperationLifetime | null>(null);
  const locked = useRef(false);
  const lastAction = useRef<
    ((scope: OperationLifetime) => Promise<void>) | null
  >(null);
  useFocusEffect(
    useCallback(() => {
      locked.current = false;
      setBusy(false);
      setProgress(null);
      setOpeningId(null);
      setImage(null);
      const scope = new OperationLifetime(session!.assertActive);
      active.current = scope;
      return () => {
        scope.cancel();
        if (active.current === scope) active.current = null;
      };
    }, [session, taskId]),
  );
  useEffect(() => {
    if (query.data)
      workspace.setAttachmentFlag(taskId, query.data.attachments.length > 0);
  }, [query.data, taskId]);
  async function perform(action: (scope: OperationLifetime) => Promise<void>) {
    const scope = active.current;
    if (!workspace.online || !synced || locked.current || !scope?.isActive())
      return;
    locked.current = true;
    lastAction.current = action;
    setBusy(true);
    setError(null);
    try {
      await action(scope);
      scope.assertActive();
    } catch (error) {
      if (scope.isActive())
        setError(
          error instanceof Error
            ? error.message
            : 'Could not load the attachment. Please retry.',
        );
    } finally {
      if (active.current === scope) {
        locked.current = false;
        setBusy(false);
        setProgress(null);
      }
    }
  }
  async function copyImage(attachment: Attachment) {
    await perform(async (scope) => {
      const uri = await downloadAttachment(session!, scope, attachment);
      scope.assertActive();
      const data = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      scope.assertActive();
      await Clipboard.setImageAsync(data);
      scope.assertActive();
    });
  }
  async function open(attachment: Attachment, share = false) {
    if (!share && isPreviewableImageType(attachment.contentType)) {
      if (workspace.online) setImage(attachment);
      return;
    }
    await perform(async (scope) => {
      setOpeningId(attachment.id);
      try {
        const uri = await downloadAttachment(session!, scope, attachment);
        scope.assertActive();
        await shareAttachment(scope, uri, attachment.contentType);
      } finally {
        if (scope.isActive()) setOpeningId(null);
      }
    });
  }
  function remove(attachment: Attachment) {
    confirm({
      title: 'Delete attachment?',
      message: `“${attachment.fileName}” will be permanently removed from this task.`,
      icon: 'delete',
      confirmLabel: 'Delete file',
      onConfirm: () => {
        void perform(async (scope) => {
          scope.assertActive();
          await api.request(
            `/attachments/${encodeURIComponent(attachment.id)}`,
            { method: 'DELETE' },
          );
          scope.assertActive();
          await client.invalidateQueries({ queryKey: options.queryKey });
        });
      },
    });
  }
  return {
    query,
    busy,
    error,
    progress,
    image,
    openingId,
    setImage,
    online: workspace.online,
    synced,
    copyImage,
    open,
    remove,
    retry: () => {
      if (lastAction.current) void perform(lastAction.current);
    },
  };
}
