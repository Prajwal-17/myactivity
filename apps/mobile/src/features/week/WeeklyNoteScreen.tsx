import { EditorContainer } from '@/components/EditorContainer';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { Alert } from 'react-native';
import { useNavigation } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { resourceQueries } from '@todo/api-client';
import type { WeeklyNote } from '@todo/domain';
import { weekNumber, weekStart as startOfWeek } from '@todo/domain/dates';
import { weeklyNotePatchSchema } from '@todo/domain';
import { MarkdownEditor } from '@/components/MarkdownEditor';
import { InlineError, Status } from '@/components/ui/feedback';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/providers/AuthProvider';
import { useWorkspace } from '@/providers/WorkspaceProvider';

export function WeeklyNoteScreen() {
  const { weekStart, type } = useLocalSearchParams<{
    weekStart: string;
    type?: string;
  }>();
  const field = type === 'review' ? 'review' : 'plan';
  const { api, user } = useAuth();
  const workspace = useWorkspace();
  const client = useQueryClient();
  const navigation = useNavigation();
  const valid =
    /^\d{4}-\d{2}-\d{2}$/.test(weekStart) &&
    startOfWeek(weekStart) === weekStart;
  const options = resourceQueries(api, user!.id).week(weekStart);
  const query = useQuery({ ...options, enabled: valid });
  const [draft, setDraft] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saved = useRef('');
  useEffect(() => {
    if (query.data && draft === null) {
      const text = query.data.weeklyNote[field];
      saved.current = text;
      setDraft(text);
    }
  }, [query.data, draft, field]);
  const dirty = draft !== null && draft !== saved.current;
  usePreventRemove(dirty && !busy, ({ data }) => {
    if (busy) return;
    Alert.alert(
      'Discard unsaved notes?',
      'Your saved weekly note will stay unchanged.',
      [
        { text: 'Keep editing', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => navigation.dispatch(data.action),
        },
      ],
    );
  });
  async function save() {
    const parsed = weeklyNotePatchSchema.safeParse({ [field]: draft });
    if (!parsed.success) {
      setError('Notes may contain up to 10,000 characters.');
      return;
    }
    if (!workspace.online) {
      setError('Reconnect to save. Your draft is still here.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await api.request<{ weeklyNote: WeeklyNote }>(
        `/weeks/${weekStart}`,
        { method: 'PATCH', body: JSON.stringify(parsed.data) },
      );
      saved.current = draft!;
      client.setQueryData(options.queryKey, result);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Could not save. Your draft is still here.',
      );
    } finally {
      setBusy(false);
    }
  }
  if (!valid)
    return (
      <Status
        title="Invalid week"
        message="Choose a week from the Week screen."
      />
    );
  if (draft === null)
    return (
      <Status
        title={query.error ? 'Could not load notes' : 'Loading notes'}
        message={query.error?.message}
        busy={query.isFetching}
        retry={() => void query.refetch()}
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
            title: `${field === 'plan' ? 'Plan' : 'Review'} · Week ${weekNumber(weekStart)}`,
          }}
        />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 24 }}
        >
          <MarkdownEditor
            label={field === 'plan' ? 'Weekly plan' : 'Weekly review'}
            value={draft}
            onChange={setDraft}
            preview={preview}
            setPreview={setPreview}
            disabled={busy || !workspace.online}
          />
          {error && <InlineError message={error} retry={() => void save()} />}
        </ScrollView>
        <View className="flex-row items-center justify-between border-t border-border px-6 py-3">
          <Text
            className="text-sm text-muted-foreground"
            accessibilityLiveRegion="polite"
          >
            {busy ? 'Saving…' : dirty ? 'Unsaved changes' : 'Saved'}
          </Text>
          <Button
            disabled={busy || !workspace.online || !dirty}
            onPress={() => void save()}
          >
            <Text>Save {field}</Text>
          </Button>
        </View>
      </SafeAreaView>
    </EditorContainer>
  );
}
