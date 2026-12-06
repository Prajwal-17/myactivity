import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as Clipboard from 'expo-clipboard';
import * as FileSystem from 'expo-file-system/legacy';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { InlineError } from '@/components/ui/feedback';
import { useAuth } from '@/features/auth/auth-context';
import {
  listStagedFiles,
  removeStagedFile,
  stageFile,
  subscribeStagedFiles,
  updateStagedFile,
  type StagedFile,
} from './staged-files';

export function DraftAttachments({
  taskId,
  onDirtyChange,
  onBusyChange,
}: {
  taskId: string;
  onDirtyChange?: (dirty: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const { session } = useAuth();
  const [files, setFiles] = useState<StagedFile[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    if (!session) return;
    await listStagedFiles(session)
      .then((items) => setFiles(items.filter((item) => item.taskId === taskId)))
      .catch(() => {});
  }, [session, taskId]);
  useEffect(() => {
    void refresh();
    return subscribeStagedFiles(() => void refresh());
  }, [refresh]);
  useEffect(() => {
    onDirtyChange?.(files.length > 0);
  }, [files.length, onDirtyChange]);
  useEffect(() => {
    onBusyChange?.(busy);
    return () => onBusyChange?.(false);
  }, [busy, onBusyChange]);
  async function action(fn: () => Promise<void>) {
    if (!session || busy) return;
    setBusy(true);
    setError(null);
    try {
      await fn();
      await refresh();
    } catch (e) {
      if (session) {
        try {
          session.assertActive();
          setError(e instanceof Error ? e.message : 'Could not add the file.');
        } catch {
          /* Account changed. */
        }
      }
    } finally {
      setBusy(false);
    }
  }
  async function pick() {
    const result = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (result.canceled) return;
    try {
      session!.assertActive();
      await stageFile(session!, taskId, result.assets[0]);
    } finally {
      await FileSystem.deleteAsync(result.assets[0].uri, {
        idempotent: true,
      }).catch(() => {});
    }
  }
  async function pasteImage() {
    const image = await Clipboard.getImageAsync({ format: 'png' });
    session!.assertActive();
    if (!image) throw new Error('There is no image on the clipboard.');
    const temp = `${FileSystem.cacheDirectory}pasted-${Date.now()}.png`;
    try {
      await FileSystem.writeAsStringAsync(
        temp,
        image.data.replace(/^data:image\/png;base64,/, ''),
        { encoding: FileSystem.EncodingType.Base64 },
      );
      session!.assertActive();
      await stageFile(session!, taskId, {
        uri: temp,
        name: 'Pasted image.png',
        mimeType: 'image/png',
      });
    } finally {
      await FileSystem.deleteAsync(temp, { idempotent: true }).catch(() => {});
    }
  }
  return (
    <View className="gap-2 border-t border-border py-4">
      <Text className="font-medium text-sm text-muted-foreground">
        Attachments
      </Text>
      <View className="flex-row gap-2">
        <Button
          variant="ghost"
          size="sm"
          disabled={busy}
          onPress={() => void action(pick)}
        >
          <Text>Add file</Text>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={busy}
          onPress={() => void action(pasteImage)}
        >
          <Text>Paste image</Text>
        </Button>
      </View>
      {files.map((file) => (
        <View key={file.id} className="flex-row items-center gap-2">
          <View className="min-w-0 flex-1">
            <Text numberOfLines={1}>{file.name}</Text>
            <Text className="text-xs text-muted-foreground">
              {file.error ?? 'Pending upload'}
            </Text>
          </View>
          {file.error && (
            <Button
              variant="ghost"
              size="sm"
              onPress={() =>
                void action(() =>
                  updateStagedFile(session!, { ...file, error: undefined }),
                )
              }
            >
              <Text>Retry</Text>
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onPress={() => void action(() => removeStagedFile(session!, file))}
          >
            <Text>Remove</Text>
          </Button>
        </View>
      ))}
      {error && <InlineError message={error} />}
    </View>
  );
}
