import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Alert } from '@/lib/alert';
import * as DocumentPicker from 'expo-document-picker';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { File, Image, Paperclip, Share2, Trash2 } from 'lucide-react-native';
import { resourceQueries } from '@todo/api-client';
import type { Attachment } from '@todo/domain';
import { isPreviewableImageType } from '@todo/domain/constants';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { InlineError } from '@/components/ui/feedback';
import { useAuth } from '@/providers/AuthProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { useWorkspace } from '@/providers/WorkspaceProvider';
import { downloadAttachment, shareAttachment, uploadAttachment } from './files';
import { ImageViewer } from './ImageViewer';
import { OperationLifetime } from '@/lib/account-session';
import { removePickedFile } from './files';

export function Attachments({ taskId }: { taskId: string }) {
  const { api, user, session } = useAuth();
  const workspace = useWorkspace();
  const { colors } = useTheme();
  const client = useQueryClient();
  const options = resourceQueries(api, user!.id).attachments(taskId);
  const query = useQuery(options);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [image, setImage] = useState<{ uri: string; name: string } | null>(
    null,
  );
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
    if (!workspace.online || locked.current || !scope?.isActive()) return;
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
  async function upload() {
    await perform(async (scope) => {
      const result = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;
      try {
        scope.assertActive();
        await uploadAttachment(
          session!,
          scope,
          taskId,
          result.assets[0],
          setProgress,
        );
        scope.assertActive();
        workspace.setAttachmentFlag(taskId, true);
        await client.invalidateQueries({ queryKey: options.queryKey });
        scope.assertActive();
      } finally {
        await removePickedFile(result.assets[0].uri);
      }
    });
  }
  async function open(attachment: Attachment, share = false) {
    await perform(async (scope) => {
      const uri = await downloadAttachment(session!, scope, attachment);
      scope.assertActive();
      if (!share && isPreviewableImageType(attachment.contentType))
        setImage({ uri, name: attachment.fileName });
      else await shareAttachment(scope, uri, attachment.contentType);
    });
  }
  function remove(attachment: Attachment) {
    Alert.alert('Delete attachment?', 'This removes the file permanently.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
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
      },
    ]);
  }
  return (
    <View className="gap-2 py-3">
      <View className="flex-row items-center justify-between">
        <Text className="font-medium text-sm text-muted-foreground">
          Attachments
        </Text>
        <Button
          variant="ghost"
          disabled={busy || !workspace.online}
          onPress={() => void upload()}
        >
          <Paperclip size={18} color={colors.foreground} />
          <Text>Add file</Text>
        </Button>
      </View>
      {query.data === undefined && !query.error && (
        <Text className="text-sm text-muted-foreground">
          {workspace.online
            ? 'Loading attachments…'
            : 'Reconnect to load files.'}
        </Text>
      )}
      {query.error && (
        <InlineError
          message={query.error.message}
          retry={() => void query.refetch()}
        />
      )}
      {query.data?.attachments.length === 0 && (
        <Text className="text-sm text-muted-foreground">
          Images and documents, up to 30 MB each.
        </Text>
      )}
      {query.data?.attachments.map((attachment) => (
        <View
          className="flex-row flex-wrap items-center gap-1"
          key={attachment.id}
        >
          <Button
            variant="ghost"
            className="min-w-0 flex-1 justify-start"
            disabled={busy || !workspace.online}
            onPress={() => void open(attachment)}
          >
            {isPreviewableImageType(attachment.contentType) ? (
              <Image size={18} color={colors['muted-foreground']} />
            ) : (
              <File size={18} color={colors['muted-foreground']} />
            )}
            <Text className="min-w-0 flex-1 text-sm">
              {attachment.fileName}
            </Text>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            disabled={busy || !workspace.online}
            accessibilityLabel={`Share ${attachment.fileName}`}
            onPress={() => void open(attachment, true)}
          >
            <Share2 size={18} color={colors.foreground} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            disabled={busy || !workspace.online}
            accessibilityLabel={`Delete ${attachment.fileName}`}
            onPress={() => remove(attachment)}
          >
            <Trash2 size={18} color={colors['destructive-foreground']} />
          </Button>
        </View>
      ))}
      {busy && (
        <Text
          className="text-sm text-muted-foreground"
          accessibilityLiveRegion="polite"
        >
          {progress === null ? 'Loading file…' : `Uploading ${progress}%…`}
        </Text>
      )}
      {error && (
        <InlineError
          message={error}
          retry={() => {
            if (lastAction.current) void perform(lastAction.current);
          }}
        />
      )}
      {image && <ImageViewer {...image} close={() => setImage(null)} />}
    </View>
  );
}
