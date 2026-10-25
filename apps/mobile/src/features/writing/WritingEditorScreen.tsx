import { ScrollView, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Eye, Pencil } from 'lucide-react-native';
import { EditorContainer } from '@/components/EditorContainer';
import { EditorFooter } from '@/components/EditorFooter';
import { MarkdownEditor } from '@/components/MarkdownEditor';
import { SafeAreaView } from '@/components/ui/safe-area';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { InlineError, Status } from '@/components/ui/feedback';
import { useTheme } from '@/providers/ThemeProvider';
import { useWritingEditor } from './use-writing-editor';
import { WritingDateTimeFields } from './WritingDateTimeFields';

export function WritingEditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const editor = useWritingEditor(id);
  const { colors } = useTheme();
  if (editor.draft === null)
    return (
      <Status
        title={
          editor.workspace.writingReady
            ? 'Thought not found'
            : 'Loading thought'
        }
        message={
          editor.workspace.error ??
          (!editor.workspace.online
            ? 'Connect to load this thought.'
            : undefined)
        }
        busy={editor.workspace.loading}
        retry={() => void editor.workspace.refresh()}
      />
    );
  return (
    <EditorContainer>
      <SafeAreaView
        edges={['bottom', 'left', 'right']}
        className="flex-1 bg-background"
      >
        <Stack.Screen
          options={{
            title: editor.isNew ? 'New thought' : 'Edit thought',
            headerTitleStyle: { fontFamily: 'Geist_500Medium', fontSize: 16 },
            headerRight: () => (
              <Button
                variant="ghost"
                size="icon"
                disabled={editor.busy}
                accessibilityLabel={
                  editor.preview ? 'Write thought' : 'Preview thought'
                }
                onPress={() => editor.setPreview(!editor.preview)}
              >
                {editor.preview ? (
                  <Pencil size={20} color={colors.foreground} />
                ) : (
                  <Eye size={20} color={colors.foreground} />
                )}
              </Button>
            ),
          }}
        />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: 20,
            paddingTop: 16,
            paddingBottom: 24,
          }}
        >
          {!editor.workspace.online && (
            <Text className="mb-4 text-sm text-muted-foreground">
              You’re offline. Thoughts save here and sync when you reconnect.
            </Text>
          )}
          <WritingDateTimeFields
            value={editor.date}
            onChange={editor.setDate}
            time={editor.time}
            onTimeChange={editor.setTime}
            disabled={editor.busy}
          />
          <View className="mb-3">
            <Text className="font-medium text-sm">What’s on your mind?</Text>
            <Text className="mt-1 text-xs text-muted-foreground">
              Markdown supported
            </Text>
          </View>
          <MarkdownEditor
            value={editor.draft}
            onChange={editor.setDraft}
            preview={editor.preview}
            setPreview={editor.setPreview}
            label="Thought"
            disabled={editor.busy}
            showHeader={false}
            fill
            placeholder="A thought, something you noticed, anything you want to remember…"
          />
          {editor.error && (
            <InlineError
              message={editor.error}
              retry={() => void editor.save()}
            />
          )}
        </ScrollView>
        <EditorFooter
          onCancel={editor.cancel}
          onSave={() => void editor.save()}
          busy={editor.busy}
          disabled={
            editor.busy ||
            !editor.dirty ||
            !editor.draft.trim() ||
            !editor.workspace.ready
          }
          label={editor.isNew ? 'Save thought' : 'Save changes'}
          status={editor.dirty ? 'Unsaved' : undefined}
        />
      </SafeAreaView>
    </EditorContainer>
  );
}
