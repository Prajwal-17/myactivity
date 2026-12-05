import {
  MAX_PROJECT_NAME_LENGTH,
  projectDescriptionLimit,
} from '@myactivity/shared/domain/constants';
import { ScrollView, View } from 'react-native';
import { Stack } from 'expo-router';
import { Controller } from 'react-hook-form';
import type { Project } from '@myactivity/shared/domain';
import { EditorContainer } from '@/components/EditorContainer';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { SafeAreaView } from '@/components/ui/safe-area';
import { InlineError } from '@/components/ui/feedback';
import { useProjectEditor } from './use-project-editor';

export function ProjectEditor({ existing }: { existing?: Project }) {
  const { form, error, busy, save } = useProjectEditor(existing);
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
          contentContainerStyle={{ padding: 20, gap: 20 }}
        >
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
          </View>
          <View className="gap-2">
            <Text className="text-sm text-muted-foreground">Description</Text>
            <Controller
              control={form.control}
              name="description"
              render={({ field }) => (
                <Input
                  value={field.value ?? ''}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  editable={!busy}
                  placeholder="Add a description"
                  accessibilityLabel="Project description"
                  maxLength={projectDescriptionLimit}
                  multiline
                />
              )}
            />
          </View>
          {error && <InlineError message={error} retry={() => void save()} />}
        </ScrollView>
      </SafeAreaView>
    </EditorContainer>
  );
}
