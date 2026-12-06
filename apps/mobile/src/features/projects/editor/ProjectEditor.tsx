import {
  MAX_PROJECT_NAME_LENGTH,
  projectDescriptionLimit,
} from '@myactivity/shared/domain/constants';
import { ScrollView, View } from 'react-native';
import { Stack } from 'expo-router';
import { Controller } from 'react-hook-form';
import { Circle } from 'lucide-react-native';
import type { Project } from '@myactivity/shared/domain';
import { EditorContainer } from '@/components/EditorContainer';
import { Input } from '@/components/ui/input';
import { SafeAreaView } from '@/components/ui/safe-area';
import { InlineError } from '@/components/ui/feedback';
import { useProjectEditor } from './use-project-editor';
import { useTheme } from '@/providers/ThemeProvider';
import { ProjectProgressRing } from '../ProjectProgressRing';

export function ProjectEditor({ existing }: { existing?: Project }) {
  const { form, error, busy, save } = useProjectEditor(existing);
  const { colors } = useTheme();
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
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 20, gap: 20 }}
        >
          <View className="flex-row items-start gap-3">
            <View className="pt-2">
              {existing ? (
                <ProjectProgressRing projectId={existing.id} size={28} />
              ) : (
                <Circle
                  size={28}
                  color={colors['project-blue']}
                  strokeWidth={2.3}
                />
              )}
            </View>
            <View className="min-w-0 flex-1">
              <Controller
                control={form.control}
                name="name"
                render={({ field }) => (
                  <Input
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    editable={!busy}
                    placeholder="New project"
                    className="min-h-12 border-0 bg-transparent px-0 text-2xl font-semibold"
                    accessibilityLabel="Project name"
                    maxLength={MAX_PROJECT_NAME_LENGTH}
                    autoFocus={!existing}
                  />
                )}
              />
              <Controller
                control={form.control}
                name="description"
                render={({ field }) => (
                  <Input
                    value={field.value ?? ''}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    editable={!busy}
                    placeholder="Add a description…"
                    className="min-h-12 border-0 bg-transparent px-0 text-sm text-muted-foreground"
                    accessibilityLabel="Project description"
                    maxLength={projectDescriptionLimit}
                    multiline
                  />
                )}
              />
            </View>
          </View>
          {error && <InlineError message={error} retry={() => void save()} />}
        </ScrollView>
      </SafeAreaView>
    </EditorContainer>
  );
}
