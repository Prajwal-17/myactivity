import { MAX_TASK_TITLE_LENGTH } from '@myactivity/shared/domain/constants';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Controller } from 'react-hook-form';
import { CornerDownRight } from 'lucide-react-native';
import { EditorContainer } from '@/components/EditorContainer';
import { EditorFooter } from '@/components/EditorFooter';
import { SafeAreaView } from '@/components/ui/safe-area';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { InlineError } from '@/components/ui/feedback';
import { MarkdownEditor } from '@/components/MarkdownEditor';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useTheme } from '@/providers/ThemeProvider';
import { Attachments } from '@/features/attachments/Attachments';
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
    busy,
    disabled,
    deleting,
    subtaskDirty,
    setSubtaskDirty,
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
                  editable={!busy}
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
                disabled={busy}
              />
            )}
          />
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
                  formDirty={form.formState.isDirty}
                  saving={form.formState.isSubmitting || deleting}
                  onDirtyChange={setSubtaskDirty}
                  onBusyChange={setSubtaskBusy}
                />
              )}
              <Attachments taskId={existing.id} />
            </>
          )}
          {!existing && !selectedParent && (
            <DraftSubtasks
              value={draftSubtasks}
              onChange={setDraftSubtasks}
              disabled={busy}
            />
          )}
          {error && (
            <InlineError
              message={error}
              retry={() => void form.handleSubmit(save)()}
            />
          )}
        </ScrollView>
        <EditorFooter
          onCancel={cancel}
          onSave={() => void form.handleSubmit(save)()}
          busy={busy}
          disabled={
            disabled || subtaskDirty || (!!existing && !form.formState.isDirty)
          }
          label={existing ? 'Save changes' : 'Create task'}
        />
      </SafeAreaView>
    </EditorContainer>
  );
}
