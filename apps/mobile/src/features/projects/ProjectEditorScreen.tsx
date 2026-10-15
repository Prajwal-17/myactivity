import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import {
  Stack,
  useLocalSearchParams,
  useNavigation,
  useRouter,
} from 'expo-router';
import { Host, Switch } from '@expo/ui';
import { Check } from 'lucide-react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  colors as projectColors,
  projectWriteSchema,
  type Project,
} from '@todo/domain';
import * as Crypto from 'expo-crypto';
import { EditorContainer } from '@/components/EditorContainer';
import { EditorFooter } from '@/components/EditorFooter';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { SafeAreaView } from '@/components/ui/safe-area';
import { InlineError, Status } from '@/components/ui/feedback';
import { NativeMenu } from '@/components/ui/native-menu';
import { Alert } from '@/lib/alert';
import { useDraftGuard } from '@/lib/use-draft-guard';
import { useWorkspace } from '@/providers/WorkspaceProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { saveProject } from './project-actions';

export function ProjectEditorScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const workspace = useWorkspace();
  // Keep the mounted editor alive while an optimistic delete removes its
  // project from the workspace, so success can finish the guarded exit.
  const cached = useRef<{ id: string; project: Project } | null>(null);
  const current = workspace.projects.find((project) => project.id === id);
  if (current && cached.current?.id !== id)
    cached.current = { id: current.id, project: current };
  if (!workspace.ready) return <Status title="Loading project" busy />;
  const existing =
    cached.current && cached.current.id === id
      ? cached.current.project
      : undefined;
  if (id && !existing)
    return (
      <Status
        title="Project unavailable"
        message="Return to Projects and refresh your workspace."
      />
    );
  return <ProjectEditor key={id ?? 'new'} existing={existing} />;
}
function ProjectEditor({ existing }: { existing?: Project }) {
  const workspace = useWorkspace();
  const router = useRouter();
  const navigation = useNavigation();
  const { colors, dark } = useTheme();
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  const [newId] = useState(() => Crypto.randomUUID());
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const form = useForm<Project>({
    resolver: zodResolver(projectWriteSchema),
    defaultValues: existing ?? {
      id: newId,
      name: '',
      color: 'violet',
      archived: false,
    },
  });
  const busy = form.formState.isSubmitting || deleting;
  const disabled = busy || !workspace.online;
  const { cancel, finish } = useDraftGuard(form.formState.isDirty, busy);
  async function save(value: Project) {
    setError(null);
    try {
      const saved = await workspace.commit((previous) =>
        saveProject(previous, value),
      );
      if (!mounted.current || !navigation.isFocused()) return;
      if (saved) {
        form.reset(value);
        finish();
      } else
        setError(
          'Could not save. Your draft is still here. Reconnect and retry.',
        );
    } catch (failure) {
      if (mounted.current)
        setError(
          failure instanceof Error
            ? failure.message
            : 'Could not save. Please retry.',
        );
    }
  }
  async function move(offset: number) {
    await workspace.commit((previous) => {
      const projects = [...previous.projects];
      const index = projects.findIndex(
        (project) => project.id === existing?.id,
      );
      const next = index + offset;
      if (index < 0 || next < 0 || next >= projects.length) return previous;
      const [project] = projects.splice(index, 1);
      projects.splice(next, 0, project);
      return { ...previous, projects };
    });
  }
  function remove() {
    if (!existing) return;
    Alert.alert('Delete project?', 'Its tasks will move to Someday.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          setDeleting(true);
          void workspace
            .commit((previous) => ({
              projects: previous.projects.filter(
                (project) => project.id !== existing.id,
              ),
              tasks: previous.tasks.map((task) =>
                task.projectId === existing.id
                  ? { ...task, projectId: null }
                  : task,
              ),
            }))
            .then((saved) => {
              if (!mounted.current || !navigation.isFocused()) return;
              if (saved) finish(() => router.dismissTo('/(tabs)/projects'));
              else setError('Could not delete the project. Please retry.');
            })
            .catch(() => {
              if (mounted.current)
                setError('Could not delete the project. Please retry.');
            })
            .finally(() => {
              if (mounted.current) setDeleting(false);
            });
        },
      },
    ]);
  }
  return (
    <EditorContainer>
      <SafeAreaView
        edges={['bottom', 'left', 'right']}
        className="flex-1 bg-background"
      >
        <Stack.Screen
          options={{
            title: existing ? 'Edit project' : 'New project',
            headerTitleStyle: { fontFamily: 'Geist_500Medium', fontSize: 16 },
            headerRight: existing
              ? () => (
                  <NativeMenu
                    label="Project actions"
                    actions={[
                      { id: 'up', title: 'Move up', attributes: { disabled } },
                      {
                        id: 'down',
                        title: 'Move down',
                        attributes: { disabled },
                      },
                      {
                        id: 'delete',
                        title: 'Delete project',
                        attributes: { disabled, destructive: true },
                      },
                    ]}
                    onAction={(id) => {
                      if (id === 'delete') remove();
                      else void move(id === 'up' ? -1 : 1);
                    }}
                  />
                )
              : undefined,
          }}
        />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ padding: 20, gap: 24 }}
        >
          {!workspace.online && (
            <Text className="text-sm text-muted-foreground">
              You’re offline. Reconnect to save this project.
            </Text>
          )}
          <View className="gap-3">
            <Text className="text-sm text-muted-foreground">Project name</Text>
            <Controller
              control={form.control}
              name="name"
              render={({ field }) => (
                <Input
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  editable={!busy}
                  placeholder="Project name"
                  accessibilityLabel="Project name"
                  maxLength={60}
                  autoFocus={!existing}
                />
              )}
            />
            {form.formState.errors.name && (
              <InlineError message={form.formState.errors.name.message!} />
            )}
          </View>
          <View className="gap-1">
            <View className="flex-row items-center justify-between">
              <Text className="text-sm text-muted-foreground">
                Project color
              </Text>
              <Button
                variant="ghost"
                size="sm"
                disabled={disabled}
                onPress={() =>
                  form.setValue(
                    'color',
                    projectColors[
                      Math.floor(Math.random() * projectColors.length)
                    ],
                    { shouldDirty: true },
                  )
                }
              >
                <Text className="text-sm text-muted-foreground">Random</Text>
              </Button>
            </View>
            <Controller
              control={form.control}
              name="color"
              render={({ field }) => (
                <View
                  className="flex-row flex-wrap gap-2"
                  accessibilityRole="radiogroup"
                >
                  {projectColors.map((color) => (
                    <Pressable
                      key={color}
                      accessibilityRole="radio"
                      accessibilityLabel={
                        color === 'orange'
                          ? 'Amber'
                          : color[0].toUpperCase() + color.slice(1)
                      }
                      accessibilityState={{
                        checked: field.value === color,
                        disabled,
                      }}
                      disabled={disabled}
                      onPress={() => field.onChange(color)}
                      className="size-12 items-center justify-center"
                    >
                      <View
                        className="size-8 items-center justify-center rounded-full"
                        style={{
                          backgroundColor:
                            colors[('project-' + color) as keyof typeof colors],
                        }}
                      >
                        {field.value === color && (
                          <Check
                            size={19}
                            color={colors.background}
                            strokeWidth={2.2}
                          />
                        )}
                      </View>
                    </Pressable>
                  ))}
                </View>
              )}
            />
          </View>
          {existing && (
            <View className="flex-row items-center justify-between border-t border-border pt-5">
              <View className="min-w-0 flex-1 gap-1">
                <Text className="text-sm">Archived</Text>
                <Text className="text-xs text-muted-foreground">
                  Keep this project out of your active lists.
                </Text>
              </View>
              <Controller
                control={form.control}
                name="archived"
                render={({ field }) => (
                  <Host
                    matchContents
                    colorScheme={dark ? 'dark' : 'light'}
                    seedColor={colors['primary-text']}
                  >
                    <Switch
                      value={!!field.value}
                      disabled={disabled}
                      onValueChange={field.onChange}
                      testID="Archive project"
                    />
                  </Host>
                )}
              />
            </View>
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
          label={existing ? 'Save changes' : 'Create project'}
        />
      </SafeAreaView>
    </EditorContainer>
  );
}
