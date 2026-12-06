import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { resourceQueries } from '@myactivity/shared/api';
import { useAuth } from '@/features/auth/auth-context';
import { OperationLifetime } from '@/features/auth/session/account-session';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { uploadAttachment } from './files';
import {
  listStagedFiles,
  removeStagedFile,
  subscribeStagedFiles,
  updateStagedFile,
  setStagedFileUploading,
} from './staged-files';

/** Mount once inside the account workspace so uploads outlive the editor. */
export function AttachmentUploadWorker() {
  const { session, api, user } = useAuth();
  const workspace = useWorkspace();
  const client = useQueryClient();
  const [version, setVersion] = useState(0);
  const running = useRef(false);
  const pending = useRef(false);
  useEffect(
    () =>
      subscribeStagedFiles(() => {
        if (running.current) pending.current = true;
        else setVersion((n) => n + 1);
      }),
    [],
  );
  useEffect(() => {
    if (!session || !user || !workspace.online || running.current) return;
    const scope = new OperationLifetime(session.assertActive);
    running.current = true;
    void (async () => {
      let processed = false;
      try {
        const files = await listStagedFiles(session);
        for (const file of files) {
          if (file.error || !workspace.remoteTaskIds.includes(file.taskId))
            continue;
          processed = true;
          setStagedFileUploading(file.id, true);
          try {
            await uploadAttachment(
              session,
              scope,
              file.taskId,
              file,
              () => {},
              file.id,
            );
            scope.assertActive();
            await removeStagedFile(session, file, true);
            workspace.setAttachmentFlag(file.taskId, true);
            void client
              .invalidateQueries({
                queryKey: resourceQueries(api, user.id).attachments(file.taskId)
                  .queryKey,
              })
              .catch(() => {});
          } catch (error) {
            if (!scope.isActive()) break;
            await updateStagedFile(session, {
              ...file,
              error:
                error instanceof Error
                  ? error.message
                  : 'Upload failed. Please retry.',
            });
          } finally {
            setStagedFileUploading(file.id, false);
          }
        }
      } finally {
        running.current = false;
        if (processed || pending.current || !scope.isActive()) {
          pending.current = false;
          setVersion((n) => n + 1);
        }
      }
    })().catch(() => {});
    return () => {
      scope.cancel();
    };
  }, [
    session,
    user?.id,
    workspace.online,
    workspace.remoteTaskIds,
    version,
    api,
    client,
  ]);
  return null;
}
