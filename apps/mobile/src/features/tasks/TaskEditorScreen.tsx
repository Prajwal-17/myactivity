import { EditorContainer } from '@/components/EditorContainer';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { SafeAreaView } from '@/components/ui/safe-area';
import {
  Stack,
  useLocalSearchParams,
  useNavigation,
  useRouter,
} from 'expo-router';
import { useDraftGuard } from '@/lib/use-draft-guard';
import { SelectField } from '@/components/ui/select-field';
import { EditorFooter } from '@/components/EditorFooter';
import { NativeMenu } from '@/components/ui/native-menu';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import DateTimePicker from '@/components/DateTimePicker';
import * as Crypto from 'expo-crypto';
import { CalendarDays, Clock3, Plus, X } from 'lucide-react-native';
import { taskWriteSchema, type Task } from '@todo/domain';
import {
  calendarDate,
  calendarDayKey,
  dayKey,
  formatTime,
  taskDateLabel,
} from '@todo/domain/dates';
import { reorderVisibleTasks } from '@todo/domain/task-order';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { InlineError, Status } from '@/components/ui/feedback';
import { MarkdownEditor } from '@/components/MarkdownEditor';
import { useWorkspace } from '@/providers/WorkspaceProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { Attachments } from '@/features/attachments/Attachments';
import { findTask, removeTask, toggleTask } from './task-actions';
import { saveTask } from './save-task';
import { TaskLinks } from './TaskTitle';

type Values = z.infer<typeof taskWriteSchema>;
export function TaskEditorScreen() {
  const { id, date, projectId, parentId } = useLocalSearchParams<{
    id: string;
    date?: string;
    projectId?: string;
    parentId?: string;
  }>();
  const workspace = useWorkspace();
  const cached = useRef<{ id: string; task: Task } | null>(null);
  const currentTask = id === 'new' ? undefined : findTask(workspace, id);
  if (currentTask && cached.current?.id !== id)
    cached.current = { id, task: currentTask };
  if (!workspace.ready) return <Status title="Loading task" busy />;
  const existing =
    id === 'new'
      ? undefined
      : cached.current?.id === id
        ? cached.current.task
        : undefined;
  if (id !== 'new' && !existing)
    return (
      <Status
        title="Task unavailable"
        message="It may have been removed. Go back and refresh your workspace."
      />
    );
  return (
    <Editor
      key={id}
      existing={existing}
      date={date}
      projectId={projectId}
      parentId={parentId}
    />
  );
}
function Editor({
  existing,
  date,
  projectId,
  parentId,
}: {
  existing?: Task;
  date?: string;
  projectId?: string;
  parentId?: string;
}) {
  const workspace = useWorkspace();
  const { colors, dark } = useTheme();
  const router = useRouter();
  const navigation = useNavigation();
  const [newId] = useState(() => Crypto.randomUUID());
  const parent = workspace.tasks.find((task) => task.id === parentId);
  const form = useForm<Values>({
    resolver: zodResolver(taskWriteSchema),
    defaultValues: existing
      ? {
          id: existing.id,
          title: existing.title,
          notes: existing.notes,
          projectId: existing.projectId,
          parentId: existing.parentId,
          date: existing.date,
          time: existing.time,
          completedAt: existing.completedAt
            ? new Date(existing.completedAt).toISOString()
            : null,
          position: existing.position,
        }
      : {
          id: newId,
          title: '',
          notes: '',
          projectId: parent?.projectId ?? projectId ?? null,
          parentId: parentId ?? null,
          date: date ?? null,
          time: null,
          completedAt: null,
          position: 0,
        },
  });
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [picker, setPicker] = useState<'date' | 'time' | null>(null);
  const [feedback, setFeedback] = useState('');
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  const [deleting, setDeleting] = useState(false);
  const busy = form.formState.isSubmitting || deleting;
  const disabled = busy || !workspace.online;
  const { cancel, finish } = useDraftGuard(form.formState.isDirty, busy);
  const selectedDate = form.watch('date');
  const time = form.watch('time');
  const selectedParent = form.watch('parentId');
  const current = findTask(workspace, existing?.id ?? newId);
  async function save(values: Values) {
    setError(null);
    try {
      const task: Task = {
        ...values,
        createdAt: current?.createdAt ?? Date.now(),
        completedAt: values.completedAt ? Date.parse(values.completedAt) : null,
        done: !!values.completedAt,
        subtasks: current?.subtasks ?? [],
      };
      const saved = await workspace.commit(
        (previous) => saveTask(previous, task),
        task.id,
      );
      if (saved && mounted.current && navigation.isFocused()) {
        form.reset(values);
        finish();
      } else if (mounted.current)
        setError(
          'Could not save. Your draft is still here. Reconnect and retry.',
        );
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Could not save. Please retry.',
      );
    }
  }
  function remove() {
    if (!existing) return;
    Alert.alert(
      'Delete task?',
      'This also permanently deletes its subtasks and attachments.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            setDeleting(true);
            void workspace
              .commit((previous) => removeTask(previous, existing.id))
              .then((saved) => {
                if (saved && mounted.current && navigation.isFocused()) {
                  form.reset();
                  finish();
                } else if (mounted.current)
                  setError('Could not delete this task. Please retry.');
              })
              .finally(() => {
                if (mounted.current) setDeleting(false);
              });
          },
        },
      ],
    );
  }
  async function move(offset: number) {
    if (!existing) return;
    await workspace.commit((previous) => {
      if (existing.parentId)
        return {
          ...previous,
          tasks: previous.tasks.map((task) => {
            if (task.id !== existing.parentId) return task;
            const children = [...task.subtasks];
            const index = children.findIndex(
              (child) => child.id === existing.id,
            );
            const to = index + offset;
            if (to < 0 || to >= children.length) return task;
            const [child] = children.splice(index, 1);
            children.splice(to, 0, child);
            return { ...task, subtasks: children };
          }),
        };
      const peers = previous.tasks.filter(
        (task) => task.projectId === existing.projectId,
      );
      const index = peers.findIndex((task) => task.id === existing.id);
      const over = peers[index + offset];
      return over
        ? {
            ...previous,
            tasks: reorderVisibleTasks(
              previous.tasks,
              peers.map((task) => task.id),
              existing.id,
              over.id,
            ),
          }
        : previous;
    }, existing.id);
  }
  const dateValue = calendarDate(selectedDate ?? dayKey());
  if (time) {
    const [hours, minutes] = time.split(':').map(Number);
    dateValue.setHours(hours, minutes);
  }
  return (
    <EditorContainer>
      <SafeAreaView
        edges={['bottom', 'left', 'right']}
        className="flex-1 bg-background"
      >
        <Stack.Screen
          options={{
            title: existing ? 'Task details' : 'New task',
            headerTitleStyle: { fontFamily: 'Geist_500Medium', fontSize: 16 },
            headerRight: existing
              ? () => (
                  <NativeMenu
                    label="Task actions"
                    actions={[
                      { id: 'up', title: 'Move up', attributes: { disabled } },
                      {
                        id: 'down',
                        title: 'Move down',
                        attributes: { disabled },
                      },
                      {
                        id: 'delete',
                        title: 'Delete task',
                        attributes: { destructive: true, disabled },
                      },
                    ]}
                    onAction={(action) => {
                      if (action === 'delete') remove();
                      else void move(action === 'up' ? -1 : 1);
                    }}
                  />
                )
              : undefined,
          }}
        />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 20,
            paddingBottom: 28,
            gap: 20,
          }}
        >
          {!workspace.online && (
            <Text className="text-sm text-muted-foreground">
              You’re offline. Reconnect to save this draft.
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
                  maxLength={300}
                  autoFocus={!existing}
                  scrollEnabled={false}
                  className="min-h-10 border-0 bg-transparent px-0 py-0 font-semibold text-2xl leading-8"
                />
              )}
            />
            {form.formState.errors.title && (
              <InlineError message={form.formState.errors.title.message!} />
            )}
          </View>
          <View className="flex-row flex-wrap items-center gap-2">
            <Controller
              control={form.control}
              name="projectId"
              render={({ field }) => (
                <SelectField
                  label="Project"
                  value={field.value ?? ''}
                  disabled={disabled || !!selectedParent}
                  onChange={(value) => field.onChange(value || null)}
                  options={[
                    { value: '', label: 'Someday' },
                    ...workspace.projects
                      .filter(
                        (project) =>
                          !project.archived || project.id === field.value,
                      )
                      .map((project) => ({
                        value: project.id,
                        label: project.name,
                        color:
                          colors[
                            ('project-' + project.color) as keyof typeof colors
                          ],
                      })),
                  ]}
                />
              )}
            />
            <Button
              variant="secondary"
              size="sm"
              disabled={disabled}
              onPress={() => setPicker('date')}
              className="border border-border px-3"
              accessibilityLabel="Schedule task"
            >
              <CalendarDays size={16} color={colors['muted-foreground']} />
              <Text>
                {selectedDate ? taskDateLabel(selectedDate) : 'Schedule'}
              </Text>
            </Button>
            {selectedDate && (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={disabled}
                  onPress={() => setPicker('time')}
                  className="border border-border px-3"
                  accessibilityLabel="Set task time"
                >
                  <Clock3 size={16} color={colors['muted-foreground']} />
                  <Text>{time ? formatTime(time) : 'Add time'}</Text>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  accessibilityLabel="Remove date and time"
                  disabled={disabled}
                  onPress={() => {
                    form.setValue('date', null, { shouldDirty: true });
                    form.setValue('time', null, { shouldDirty: true });
                  }}
                >
                  <X size={17} color={colors['muted-foreground']} />
                </Button>
              </>
            )}
          </View>
          {picker && (
            <View>
              <DateTimePicker
                accentColor={colors['primary-text']}
                value={dateValue}
                mode={picker}
                themeVariant={dark ? 'dark' : 'light'}
                onDismiss={() => setPicker(null)}
                onValueChange={(_event, value) => {
                  setPicker(null);
                  if (picker === 'date')
                    form.setValue('date', calendarDayKey(value), {
                      shouldDirty: true,
                    });
                  else
                    form.setValue(
                      'time',
                      String(value.getHours()).padStart(2, '0') +
                        ':' +
                        String(value.getMinutes()).padStart(2, '0'),
                      { shouldDirty: true },
                    );
                }}
              />
              {picker === 'time' && (
                <Button
                  variant="ghost"
                  onPress={() => {
                    form.setValue('time', null, { shouldDirty: true });
                    setPicker(null);
                  }}
                >
                  <Text>Remove time</Text>
                </Button>
              )}
            </View>
          )}
          {form.formState.errors.time && (
            <InlineError message={form.formState.errors.time.message!} />
          )}
          <Controller
            control={form.control}
            name="notes"
            render={({ field }) => (
              <MarkdownEditor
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
          <View className="gap-2">
            <Text className="text-xs font-medium text-muted-foreground">
              Parent task
            </Text>
            <Controller
              control={form.control}
              name="parentId"
              render={({ field }) => (
                <SelectField
                  label="Parent task"
                  value={field.value ?? ''}
                  disabled={disabled || !!existing?.subtasks.length}
                  onChange={(value) => {
                    field.onChange(value || null);
                    const parent = workspace.tasks.find(
                      (task) => task.id === value,
                    );
                    if (parent)
                      form.setValue('projectId', parent.projectId, {
                        shouldDirty: true,
                      });
                  }}
                  options={[
                    { value: '', label: 'None' },
                    ...workspace.tasks
                      .filter((task) => task.id !== existing?.id)
                      .map((task) => ({ value: task.id, label: task.title })),
                  ]}
                />
              )}
            />
          </View>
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
                <View className="gap-1">
                  <View className="flex-row items-center justify-between">
                    <Text className="font-medium text-xs text-muted-foreground">
                      Subtasks
                    </Text>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={disabled || form.formState.isDirty}
                      onPress={() =>
                        router.push({
                          pathname: '/task/[id]',
                          params: { id: 'new', parentId: existing.id },
                        })
                      }
                    >
                      <Plus size={17} color={colors['muted-foreground']} />
                      <Text>Add</Text>
                    </Button>
                  </View>
                  {current?.subtasks.map((child) => (
                    <View key={child.id} className="flex-row items-start">
                      <Checkbox
                        checked={child.done}
                        accessibilityLabel={'Complete ' + child.title}
                        disabled={disabled}
                        onCheckedChange={() =>
                          void workspace.commit((previous) =>
                            toggleTask(previous, child),
                          )
                        }
                      />
                      <Button
                        variant="ghost"
                        className="min-w-0 flex-1 justify-start px-0"
                        disabled={busy || form.formState.isDirty}
                        onPress={() =>
                          router.push({
                            pathname: '/task/[id]',
                            params: { id: child.id },
                          })
                        }
                      >
                        <Text
                          className={
                            'text-sm text-left ' +
                            (child.done
                              ? 'line-through text-muted-foreground'
                              : '')
                          }
                        >
                          {child.title}
                        </Text>
                      </Button>
                    </View>
                  ))}
                  {form.formState.isDirty && (
                    <Text className="text-xs text-muted-foreground">
                      Save your changes before opening or adding a subtask.
                    </Text>
                  )}
                </View>
              )}
              <Attachments taskId={existing.id} />
            </>
          )}
          {!existing && (
            <Text className="text-xs text-muted-foreground">
              Save to add subtasks and files.
            </Text>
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
          disabled={disabled}
          label={existing ? 'Save changes' : 'Create task'}
        />
      </SafeAreaView>
    </EditorContainer>
  );
}
