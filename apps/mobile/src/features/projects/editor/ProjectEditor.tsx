import { MAX_PROJECT_NAME_LENGTH } from '@myactivity/shared/domain/constants';
import { ScrollView, View } from 'react-native';
import { Stack } from 'expo-router';
import { Host, Switch } from '@expo/ui';
import { Controller } from 'react-hook-form';
import type { Project } from '@myactivity/shared/domain';
import { EditorContainer } from '@/components/EditorContainer';
import { EditorFooter } from '@/components/EditorFooter';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { SafeAreaView } from '@/components/ui/safe-area';
import { InlineError } from '@/components/ui/feedback';
import { NativeMenu } from '@/components/ui/native-menu';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useTheme } from '@/providers/ThemeProvider';
import { useProjectEditor } from './use-project-editor';
import { ProjectColorPicker } from './ProjectColorPicker';

export function ProjectEditor({ existing }: { existing?: Project }) {
  const { form, error, busy, disabled, cancel, save, move, remove } =
    useProjectEditor(existing);
  const workspace = useWorkspace();
  const { colors, dark } = useTheme();
  return (
    <EditorContainer>
      <SafeAreaView
        edges={['bottom', 'left', 'right']}
        className="flex-1 bg-background"
      >
        <Stack.Screen
          options={{
            title: existing ? 'Edit project' : 'New project',
            headerTitleStyle: { fontFamily: 'Geist_500Medium', fontSize: 15 },
            headerRight: existing
              ? () => (
                  <NativeMenu
                    label="Project actions"
                    actions={[
                      {
                        id: 'up',
                        title: 'Move up',
                        icon: 'up',
                        attributes: { disabled },
                      },
                      {
                        id: 'down',
                        title: 'Move down',
                        icon: 'down',
                        attributes: { disabled },
                      },
                      {
                        id: 'delete',
                        title: 'Delete project',
                        icon: 'delete',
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
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ padding: 20, gap: 20 }}
        >
          {!workspace.online && (
            <Text className="text-sm text-muted-foreground">
              You’re offline. Changes save here and sync when you reconnect.
            </Text>
          )}
          <View className="gap-2">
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
                  maxLength={MAX_PROJECT_NAME_LENGTH}
                  autoFocus={!existing}
                />
              )}
            />
            {form.formState.errors.name && (
              <InlineError message={form.formState.errors.name.message!} />
            )}
          </View>
          <Controller
            control={form.control}
            name="color"
            render={({ field }) => (
              <ProjectColorPicker
                value={field.value}
                onChange={field.onChange}
                disabled={disabled}
              />
            )}
          />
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
