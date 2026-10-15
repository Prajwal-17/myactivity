import { saveProject } from './project-actions';
import { EditorContainer } from '@/components/EditorContainer';
import { useEffect, useRef, useState } from 'react';
import { usePreventRemove } from 'expo-router/react-navigation';
import { ScrollView, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Stack,
  useLocalSearchParams,
  useRouter,
  useNavigation,
} from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  colors as projectColors,
  projectWriteSchema,
  type Project,
} from '@todo/domain';
import * as Crypto from 'expo-crypto';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Checkbox } from '@/components/ui/checkbox';
import { InlineError } from '@/components/ui/feedback';
import { useWorkspace } from '@/providers/WorkspaceProvider';
import { useTheme } from '@/providers/ThemeProvider';

export function ProjectEditorScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const workspace = useWorkspace();
  const router = useRouter();
  const navigation = useNavigation();
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  const { colors } = useTheme();
  const existing = workspace.projects.find((project) => project.id === id);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<Project>({
    resolver: zodResolver(projectWriteSchema),
    defaultValues: existing ?? {
      id: Crypto.randomUUID(),
      name: '',
      color: 'violet',
      archived: false,
    },
  });
  const [deleting, setDeleting] = useState(false);
  const busy = form.formState.isSubmitting || deleting;
  const disabled = busy || !workspace.online;
  usePreventRemove(form.formState.isDirty && !busy, ({ data }) => {
    Alert.alert('Discard unsaved project?', 'Your draft has not been saved.', [
      { text: 'Keep editing', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => navigation.dispatch(data.action),
      },
    ]);
  });
  async function save(value: Project) {
    setError(null);
    const saved = await workspace.commit((previous) =>
      saveProject(previous, value),
    );
    if (!mounted.current || !navigation.isFocused()) return;
    if (saved) {
      form.reset(value);
      router.back();
    } else
      setError(
        'Could not save the project. Your draft is still here. Reconnect and retry.',
      );
  }
  function remove() {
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
                (project) => project.id !== id,
              ),
              tasks: previous.tasks.map((task) =>
                task.projectId === id ? { ...task, projectId: null } : task,
              ),
            }))
            .then((saved) => {
              if (!mounted.current || !navigation.isFocused()) return;
              if (saved) {
                form.reset();
                router.replace('/(tabs)/projects');
              } else setError('Could not delete the project. Please retry.');
            })
            .finally(() => {
              if (mounted.current) setDeleting(false);
            });
        },
      },
    ]);
  }
  async function move(offset: number) {
    await workspace.commit((previous) => {
      const projects = [...previous.projects];
      const index = projects.findIndex((project) => project.id === id);
      const next = index + offset;
      if (next < 0 || next >= projects.length) return previous;
      const [project] = projects.splice(index, 1);
      projects.splice(next, 0, project);
      return { ...previous, projects };
    });
  }
  if (id && !existing)
    return (
      <Text className="p-6">
        Project unavailable. Return to Projects and refresh.
      </Text>
    );
  return (
    <EditorContainer>
      <SafeAreaView
        edges={['bottom', 'left', 'right']}
        className="flex-1 bg-background"
      >
        <Stack.Screen
          options={{ title: existing ? 'Edit project' : 'New project' }}
        />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 24, gap: 20 }}
        >
          <Text className="font-medium">Name</Text>
          <Controller
            control={form.control}
            name="name"
            render={({ field }) => (
              <Input
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                editable={!disabled}
                accessibilityLabel="Project name"
                maxLength={60}
                autoFocus={!existing}
              />
            )}
          />
          {form.formState.errors.name && (
            <InlineError message={form.formState.errors.name.message!} />
          )}
          <Text className="font-medium">Color</Text>
          <Controller
            control={form.control}
            name="color"
            render={({ field }) => (
              <View className="flex-row flex-wrap gap-2">
                {projectColors.map((color) => (
                  <Button
                    key={color}
                    variant={field.value === color ? 'secondary' : 'ghost'}
                    disabled={disabled}
                    accessibilityState={{ selected: field.value === color }}
                    onPress={() => field.onChange(color)}
                  >
                    <Text style={{ color: colors[`project-${color}`] }}>
                      {color === 'orange'
                        ? 'Amber'
                        : color[0].toUpperCase() + color.slice(1)}
                    </Text>
                  </Button>
                ))}
              </View>
            )}
          />
          <Controller
            control={form.control}
            name="archived"
            render={({ field }) => (
              <View className="flex-row items-center">
                <Checkbox
                  checked={!!field.value}
                  onCheckedChange={field.onChange}
                  disabled={disabled}
                  accessibilityLabel="Archive project"
                />
                <Text>Archived</Text>
              </View>
            )}
          />
          {existing && (
            <View className="flex-row flex-wrap gap-2">
              <Button
                variant="secondary"
                disabled={disabled}
                onPress={() => void move(-1)}
              >
                <Text>Move up</Text>
              </Button>
              <Button
                variant="secondary"
                disabled={disabled}
                onPress={() => void move(1)}
              >
                <Text>Move down</Text>
              </Button>
            </View>
          )}
          {error && (
            <InlineError
              message={error}
              retry={() => void form.handleSubmit(save)()}
            />
          )}
          {existing && (
            <Button variant="ghost" disabled={disabled} onPress={remove}>
              <Text className="text-destructive-foreground">
                Delete project
              </Text>
            </Button>
          )}
        </ScrollView>
        <View className="flex-row gap-3 border-t border-border px-6 py-3">
          <Button
            variant="ghost"
            className="flex-1"
            onPress={() => router.back()}
          >
            <Text>Cancel</Text>
          </Button>
          <Button
            className="flex-1"
            disabled={disabled}
            onPress={() => void form.handleSubmit(save)()}
          >
            <Text>{busy ? 'Saving…' : 'Save project'}</Text>
          </Button>
        </View>
      </SafeAreaView>
    </EditorContainer>
  );
}
