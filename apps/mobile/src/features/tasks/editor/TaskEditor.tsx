import { MAX_TASK_TITLE_LENGTH } from '@myactivity/shared/domain/constants';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Controller } from 'react-hook-form';
import {
  CornerDownRight,
  ListChecks,
  Paperclip,
  AlignLeft,
} from 'lucide-react-native';
import { EditorContainer } from '@/components/EditorContainer';
import { EditorFooter } from '@/components/EditorFooter';
import { SafeAreaView } from '@/components/ui/safe-area';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { InlineError } from '@/components/ui/feedback';
import { MarkdownEditor } from '@/components/MarkdownEditor';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useTheme } from '@/providers/ThemeProvider';
import { Attachments } from '@/features/attachments/Attachments';
import { DraftAttachments } from '@/features/attachments/DraftAttachments';
import { TaskLinks } from '../TaskTitle';
import { useTaskEditor, type TaskEditorProps } from './use-task-editor';
import { TaskEditorHeader } from './TaskEditorHeader';
import { TaskScheduleFields } from './TaskScheduleFields';
import { TaskEditorSubtasks } from './TaskEditorSubtasks';
import { DraftSubtasks } from './DraftSubtasks';

export function TaskEditor(props: TaskEditorProps) {
  const { existing } = props;
  const {
    form,
    current,
    error,
    retry,
    saving,
    done,
    busy,
    disabled,
    deleting,
    subtaskDirty,
    setSubtaskDirty,
    setAttachmentDirty,
    setSubtaskBusy,
    draftSubtasks,
    setDraftSubtasks,
    cancel,
    save,
    remove,
    move,
  } = useTaskEditor(props);
  const workspace = useWorkspace();
  const { colors } = useTheme();
  const [preview, setPreview] = useState(false);
  const [showNotes, setShowNotes] = useState(!!existing);
  const [showChecklist, setShowChecklist] = useState(false);
  const [showFiles, setShowFiles] = useState(false);
  const [feedback, setFeedback] = useState('');
  const selectedParent = form.watch('parentId');
  return (
    <EditorContainer>
      <SafeAreaView
        edges={['bottom', 'left', 'right']}
        className="flex-1 bg-background"
      >
        <TaskEditorHeader
          existing={!!existing}
          form={form}
          disabled={disabled}
          remove={remove}
          move={move}
        />
        <ScrollView
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 16,
            paddingBottom: 24,
            gap: 16,
          }}
        >
          {!workspace.online && (
            <Text className="text-sm text-muted-foreground">
              You’re offline. Changes save here and sync when you reconnect.
            </Text>
          )}
          <View>
            <Controller
              control={form.control}
              name="title"
              render={({ field }) => (
                <Input
                  multiline
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  editable={!disabled}
                  accessibilityLabel="Task title"
                  placeholder="What needs to be done?"
                  maxLength={MAX_TASK_TITLE_LENGTH}
                  autoFocus={!existing}
                  scrollEnabled={false}
                  className="min-h-12 border-0 bg-transparent px-0 py-1 font-semibold text-xl leading-7"
                />
              )}
            />
            {form.formState.errors.title && (
              <InlineError message={form.formState.errors.title.message!} />
            )}
          </View>
          {selectedParent && (
            <View className="flex-row items-center gap-2">
              <CornerDownRight size={15} color={colors['muted-foreground']} />
              <Text
                className="min-w-0 flex-1 text-sm text-muted-foreground"
                numberOfLines={2}
              >
                {workspace.tasks.find((task) => task.id === selectedParent)
                  ?.title ?? 'Parent task'}
              </Text>
            </View>
          )}
          <TaskScheduleFields form={form} disabled={disabled} />
          {!existing && (
            <View className="flex-row flex-wrap gap-1">
              <Button
                variant="ghost"
                size="sm"
                onPress={() => setShowNotes((value) => !value)}
                accessibilityState={{ expanded: showNotes }}
              >
                <AlignLeft size={16} color={colors['muted-foreground']} />
                <Text>Notes</Text>
              </Button>
              {!selectedParent && (
                <Button
                  variant="ghost"
                  size="sm"
                  onPress={() => setShowChecklist((value) => !value)}
                  accessibilityState={{ expanded: showChecklist }}
                >
                  <ListChecks size={16} color={colors['muted-foreground']} />
                  <Text>Checklist</Text>
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onPress={() => setShowFiles((value) => !value)}
                accessibilityState={{ expanded: showFiles }}
              >
                <Paperclip size={16} color={colors['muted-foreground']} />
                <Text>Files</Text>
              </Button>
            </View>
          )}
          {showNotes && (
            <Controller
              control={form.control}
              name="notes"
              render={({ field }) => (
                <MarkdownEditor
                  compact
                  label="Description"
                  value={field.value}
                  onChange={field.onChange}
                  preview={preview}
                  setPreview={setPreview}
                  disabled={disabled}
                />
              )}
            />
          )}
          <TaskLinks title={form.watch('title')} notify={setFeedback} />
          {!!feedback && (
            <Text
              accessibilityLiveRegion="polite"
              className="text-sm text-muted-foreground"
            >
              {feedback}
            </Text>
          )}
          {existing && (
            <>
              <View className="flex-row items-center">
                <Controller
                  control={form.control}
                  name="completedAt"
                  render={({ field }) => (
                    <Checkbox
                      accessibilityLabel="Task completed"
                      checked={!!field.value}
                      disabled={disabled}
                      onCheckedChange={(value) =>
                        field.onChange(value ? new Date().toISOString() : null)
                      }
                    />
                  )}
                />
                <Text className="text-sm">Completed</Text>
              </View>
              {!existing.parentId && (
                <TaskEditorSubtasks
                  task={current ?? existing}
                  disabled={disabled}
                  busy={busy}
                  formDirty={false}
                  saving={saving || deleting}
                  onDirtyChange={setSubtaskDirty}
                  onBusyChange={setSubtaskBusy}
                />
              )}
              <Attachments taskId={existing.id} />
            </>
          )}
          {!existing && !selectedParent && showChecklist && (
            <DraftSubtasks
              value={draftSubtasks}
              onChange={setDraftSubtasks}
              disabled={busy}
            />
          )}
          {!existing && showFiles && (
            <DraftAttachments
              taskId={form.getValues('id')}
              onDirtyChange={setAttachmentDirty}
            />
          )}
          {error && (
            <InlineError
              message={error}
              retry={existing ? retry : () => void form.handleSubmit(save)()}
            />
          )}
        </ScrollView>
        {existing ? (
          <View className="border-t border-border bg-background px-5 py-3">
            {saving && (
              <Text
                className="pb-2 text-center text-xs text-muted-foreground"
                accessibilityLiveRegion="polite"
              >
                Saving on this device…
              </Text>
            )}
            <Button
              disabled={disabled || subtaskDirty}
              onPress={() => void done()}
            >
              <Text>Done</Text>
            </Button>
          </View>
        ) : (
          <EditorFooter
            onCancel={cancel}
            onSave={() => void form.handleSubmit(save)()}
            busy={busy}
            disabled={disabled || subtaskDirty}
            label="Add"
          />
        )}
      </SafeAreaView>
    </EditorContainer>
  );
}
