import { ActivityIndicator, View } from 'react-native';
import { File } from 'lucide-react-native';
import { isPreviewableImageType } from '@myactivity/shared/domain/constants';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { InlineError } from '@/components/ui/feedback';
import { useTheme } from '@/providers/ThemeProvider';
import { ImageViewer } from './ImageViewer';
import { useAttachments } from './use-attachments';
import { AttachmentThumbnail } from './AttachmentThumbnail';
import { NativeMenu } from '@/components/ui/native-menu';
import { DraftAttachments } from './DraftAttachments';

export function Attachments({ taskId }: { taskId: string }) {
  const { colors } = useTheme();
  const {
    query,
    busy,
    error,
    progress,
    image,
    openingId,
    setImage,
    online,
    synced,
    copyImage,
    open,
    remove,
    retry,
  } = useAttachments(taskId);
  return (
    <View className="gap-2 border-t border-border py-4">
      <DraftAttachments taskId={taskId} />
      {query.data === undefined && !query.error && (
        <Text className="text-sm text-muted-foreground">
          {!synced
            ? 'Files can be added after this task syncs.'
            : online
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
          className="min-h-16 flex-row items-center gap-2 border-b border-border"
          key={attachment.id}
        >
          <Button
            variant="ghost"
            className="min-h-16 min-w-0 flex-1 justify-start gap-3 px-0"
            accessibilityLabel={'Open ' + attachment.fileName}
            disabled={busy || !online}
            onPress={() => void open(attachment)}
          >
            {isPreviewableImageType(attachment.contentType) ? (
              <AttachmentThumbnail id={attachment.id} />
            ) : (
              <View className="size-10 items-center justify-center rounded-lg bg-secondary">
                <File size={20} color={colors['muted-foreground']} />
              </View>
            )}
            <View className="min-w-0 flex-1 gap-1">
              <Text className="text-left text-sm" numberOfLines={1}>
                {attachment.fileName}
              </Text>
              <Text className="text-left text-xs text-muted-foreground">
                {openingId === attachment.id
                  ? 'Opening…'
                  : attachment.size >= 1024 * 1024
                    ? (attachment.size / (1024 * 1024)).toFixed(1) + ' MB'
                    : Math.max(1, Math.ceil(attachment.size / 1024)) + ' KB'}
              </Text>
            </View>
            {openingId === attachment.id && (
              <ActivityIndicator
                size="small"
                color={colors['primary-text']}
                accessibilityLabel={'Opening ' + attachment.fileName}
              />
            )}
          </Button>
          <NativeMenu
            label={'File options for ' + attachment.fileName}
            actions={[
              {
                id: 'open',
                title: isPreviewableImageType(attachment.contentType)
                  ? 'Preview image'
                  : 'Open file',
                icon: 'open',
                attributes: { disabled: busy || !online },
              },
              {
                id: 'share',
                title: 'Share file',
                icon: 'share',
                attributes: { disabled: busy || !online },
              },
              ...(isPreviewableImageType(attachment.contentType)
                ? [
                    {
                      id: 'copy',
                      title: 'Copy image',
                      attributes: { disabled: busy || !online },
                    },
                  ]
                : []),
              {
                id: 'delete',
                title: 'Delete attachment',
                icon: 'delete',
                attributes: { disabled: busy || !online, destructive: true },
              },
            ]}
            onAction={(action) => {
              if (action === 'delete') remove(attachment);
              else if (action === 'copy') void copyImage(attachment);
              else void open(attachment, action === 'share');
            }}
          />
        </View>
      ))}
      {busy && progress !== null && (
        <View className="gap-2 py-2" accessibilityLiveRegion="polite">
          <Text className="text-xs text-muted-foreground">
            Uploading {progress}%
          </Text>
          <View className="h-1 overflow-hidden rounded-full bg-secondary">
            <View
              className="h-1 rounded-full bg-primary"
              style={{ width: `${progress}%` }}
            />
          </View>
        </View>
      )}
      {error && <InlineError message={error} retry={retry} />}
      {image && <ImageViewer attachment={image} close={() => setImage(null)} />}
    </View>
  );
}
