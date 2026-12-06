import { MAX_TASK_TITLE_LENGTH } from '@myactivity/shared/domain/constants';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  Platform,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { Controller } from 'react-hook-form';
import {
  CalendarDays,
  CornerDownRight,
  Eye,
  ListChecks,
  Paperclip,
  Pencil,
  X,
} from 'lucide-react-native';
import { Folder, Inbox } from '@/components/ui/filled-icons';
import { Text } from '@/components/ui/text';
import { AutoGrowInput } from '@/components/ui/auto-grow-input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { InlineError } from '@/components/ui/feedback';
import { MarkdownEditor } from '@/components/MarkdownEditor';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useTheme } from '@/providers/ThemeProvider';
import { useConfirm } from '@/providers/ConfirmDialogProvider';
import { Attachments } from '@/features/attachments/Attachments';
import { DraftAttachments } from '@/features/attachments/DraftAttachments';
import { TaskLinks } from '../TaskTitle';
import { useTaskEditor, type TaskEditorProps } from './use-task-editor';
import { TaskEditorActions } from './TaskEditorHeader';
import { TaskScheduleFields, type TaskPicker } from './TaskScheduleFields';
import { TaskEditorSubtasks } from './TaskEditorSubtasks';
import { DraftSubtasks } from './DraftSubtasks';
import { useTaskComposer } from './task-composer-context';

export function TaskEditor(props: TaskEditorProps) {
  const { existing, onClose } = props;
  const inline = !!onClose;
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
    setAttachmentBusy,
    attachmentBusy,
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
  const insets = useSafeAreaInsets();
  const confirm = useConfirm();
  const composer = useTaskComposer();
  const [preview, setPreview] = useState(false);
  const [showChecklist, setShowChecklist] = useState(
    !!existing && !existing.parentId,
  );
  const [showFiles, setShowFiles] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const [picker, setPicker] = useState<TaskPicker>(null);
  const [feedback, setFeedback] = useState('');
  const selectedParent = form.watch('parentId');
  const title = form.watch('title');
  const notes = form.watch('notes');
  const projectId = form.watch('projectId');
  const list = form.watch('undatedList');
  const destination = projectId
    ? (workspace.projects.find((project) => project.id === projectId)?.name ??
      'Project')
    : list === 'anytime'
      ? 'Anytime'
      : list === 'someday'
        ? 'Someday'
        : 'Inbox';

  const closeRef = useRef<(afterClose?: () => void) => void>(() => {});
  closeRef.current = (afterClose) => {
    if (disabled) return;
    const close = () => void done(afterClose);
    if (subtaskDirty) {
      confirm({
        title: 'Discard subtask draft?',
        message: 'The unfinished subtask will be lost.',
        icon: 'discard',
        cancelLabel: 'Keep editing',
        confirmLabel: 'Discard',
        onConfirm: close,
      });
    } else close();
  };
  const register = composer?.register;
  useEffect(() => {
    if (!inline || !existing || !register) return;
    return register(existing.id, (afterClose) => closeRef.current(afterClose));
  }, [inline, existing?.id, register]);
  useFocusEffect(
    useCallback(() => {
      if (!inline || Platform.OS !== 'android') return;
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          closeRef.current();
          return true;
        },
      );
      return () => subscription.remove();
    }, [inline]),
  );
  const close = () => {
    if (existing) closeRef.current();
    else if (title.trim() && !disabled) void form.handleSubmit(save)();
    else if (!title.trim()) cancel();
  };

  const body = (
    <>
      {!workspace.online && (
        <Text className="px-4 pt-3 text-sm text-muted-foreground">
          You’re offline. Changes save here and sync when you reconnect.
        </Text>
      )}
      <View className="flex-row items-start pt-1">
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
        <View className="min-w-0 flex-1">
          <Controller
            control={form.control}
            name="title"
            render={({ field }) => (
              <AutoGrowInput
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                editable={!disabled}
                accessibilityLabel="Task title"
                placeholder="What needs to be done?"
                maxLength={MAX_TASK_TITLE_LENGTH}
                autoFocus={!existing}
                maxHeight={160}
                submitBehavior={existing ? 'newline' : 'submit'}
                returnKeyType={existing ? 'default' : 'done'}
                onSubmitEditing={
                  existing
                    ? undefined
                    : () => {
                        if (!disabled) void form.handleSubmit(save)();
                      }
                }
                onKeyPress={(event) => {
                  if (inline && event.nativeEvent.key === 'Escape')
                    closeRef.current();
                }}
                className="min-h-12 border-0 bg-transparent px-0 py-2 font-semibold text-base leading-6 focus-visible:ring-0 focus-visible:border-transparent"
              />
            )}
          />
          {form.formState.errors.title && (
            <InlineError message={form.formState.errors.title.message!} />
          )}
        </View>
        {!inline && (
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full"
            accessibilityLabel={
              !existing && title.trim()
                ? 'Save and close task composer'
                : 'Close task composer'
            }
            disabled={busy}
            onPress={close}
          >
            <X size={19} color={colors['muted-foreground']} />
          </Button>
        )}
      </View>
      <View className="ml-12 mr-4">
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
        <Controller
          control={form.control}
          name="notes"
          render={({ field }) => (
            <MarkdownEditor
              composer
              showHeader={false}
              label="Description"
              placeholder="Add notes…"
              value={field.value}
              onChange={field.onChange}
              preview={preview}
              setPreview={setPreview}
              disabled={disabled}
              onEscape={inline ? () => closeRef.current() : undefined}
            />
          )}
        />
        <TaskLinks title={title} notify={setFeedback} />
        {!!feedback && (
          <Text
            accessibilityLiveRegion="polite"
            className="text-sm text-muted-foreground"
          >
            {feedback}
          </Text>
        )}
        {existing && !selectedParent && showChecklist && (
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
        {!existing && !selectedParent && showChecklist && (
          <DraftSubtasks
            value={draftSubtasks}
            onChange={setDraftSubtasks}
            disabled={busy}
          />
        )}
        {(showSchedule || picker) && (
          <TaskScheduleFields
            form={form}
            disabled={disabled}
            showFields={showSchedule}
            panel={picker}
            onPanelChange={setPicker}
          />
        )}
        {showFiles &&
          (existing ? (
            <Attachments taskId={existing.id} />
          ) : (
            <DraftAttachments
              taskId={form.getValues('id')}
              onDirtyChange={setAttachmentDirty}
              onBusyChange={setAttachmentBusy}
            />
          ))}
        {error && (
          <InlineError
            message={error}
            retry={existing ? retry : () => void form.handleSubmit(save)()}
          />
        )}
      </View>
      <View className="flex-row items-center justify-end px-2">
        {existing && saving && (
          <Text
            className="mr-auto pl-3 text-xs text-muted-foreground"
            accessibilityLiveRegion="polite"
          >
            Saving…
          </Text>
        )}
        {!!notes.trim() && (
          <Button
            variant="ghost"
            size="icon"
            accessibilityLabel={
              preview ? 'Edit description' : 'Preview description'
            }
            onPress={() => setPreview(!preview)}
          >
            {preview ? (
              <Pencil
                size={18}
                strokeWidth={1.8}
                color={colors['muted-foreground']}
              />
            ) : (
              <Eye
                size={18}
                strokeWidth={1.8}
                color={colors['muted-foreground']}
              />
            )}
          </Button>
        )}
        {!selectedParent && (
          <Button
            variant="ghost"
            size="icon"
            accessibilityLabel="Checklist"
            accessibilityState={{ expanded: showChecklist }}
            disabled={!!existing && subtaskDirty}
            onPress={() => setShowChecklist(!showChecklist)}
          >
            <ListChecks
              size={19}
              strokeWidth={1.8}
              color={
                showChecklist
                  ? colors['primary-text']
                  : colors['muted-foreground']
              }
            />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          accessibilityLabel="Schedule and move"
          accessibilityState={{ expanded: showSchedule }}
          onPress={() => setShowSchedule(!showSchedule)}
        >
          <CalendarDays
            size={19}
            strokeWidth={1.8}
            color={
              showSchedule ? colors['primary-text'] : colors['muted-foreground']
            }
          />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          accessibilityLabel="Files"
          disabled={attachmentBusy}
          accessibilityState={{ expanded: showFiles }}
          onPress={() => setShowFiles(!showFiles)}
        >
          <Paperclip
            size={19}
            strokeWidth={1.8}
            color={
              showFiles ? colors['primary-text'] : colors['muted-foreground']
            }
          />
        </Button>
        {existing && (
          <TaskEditorActions
            form={form}
            disabled={disabled}
            remove={remove}
            move={move}
          />
        )}
      </View>
    </>
  );
  const footer = (
    <View className="min-h-14 flex-row items-center gap-2 border-t border-border px-3 py-1">
      <Button
        variant="ghost"
        className="min-w-0 flex-1 justify-start gap-2 px-2"
        accessibilityLabel={`Move: ${destination}`}
        disabled={disabled || !!selectedParent}
        onPress={() => setPicker('move')}
      >
        {projectId ? (
          <Folder size={17} color={colors['project-blue']} />
        ) : (
          <Inbox size={17} color={colors['list-inbox']} />
        )}
        <Text
          numberOfLines={1}
          className="min-w-0 shrink text-left text-sm text-muted-foreground"
        >
          {destination}
        </Text>
      </Button>
      {(saving || (!existing && busy)) && (
        <Text
          className="text-xs text-muted-foreground"
          accessibilityLiveRegion="polite"
        >
          Saving…
        </Text>
      )}
    </View>
  );
  const cardStyle = {
    backgroundColor: colors.card,
    borderRadius: inline ? 14 : 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 4,
  } as const;
  if (inline) {
    return (
      <View testID="task-composer-card" style={cardStyle} className="my-1">
        {body}
        {!existing && footer}
      </View>
    );
  }
  return (
    <View style={{ flex: 1 }}>
      <Pressable
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: 0,
          right: 0,
          backgroundColor: '#00000080',
        }}
        accessibilityRole="button"
        accessibilityLabel="Dismiss task composer"
        onPress={close}
      />
      <KeyboardAvoidingView
        behavior="height"
        automaticOffset
        pointerEvents="box-none"
        style={{ flex: 1, justifyContent: 'flex-end' }}
      >
        <View
          testID="task-composer-card"
          accessibilityViewIsModal
          style={[
            cardStyle,
            {
              width: '100%',
              maxWidth: 560,
              maxHeight: '90%',
              alignSelf: 'center',
              marginBottom: Math.max(insets.bottom, 12),
              overflow: 'hidden',
            },
          ]}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            style={{ flexGrow: 0 }}
          >
            {body}
          </ScrollView>
          {!existing && footer}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
