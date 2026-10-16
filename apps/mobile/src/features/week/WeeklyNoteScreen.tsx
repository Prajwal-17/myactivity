import { EditorContainer } from '@/components/EditorContainer';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from '@/components/ui/safe-area';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useDraftGuard } from '@/lib/use-draft-guard';
import { EditorFooter } from '@/components/EditorFooter';
import { Eye, Pencil } from 'lucide-react-native';
import { useTheme } from '@/providers/ThemeProvider';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { resourceQueries } from '@myactivity/shared/api';
import { emptyWeek } from '@myactivity/shared/api/local-workspace';
import {
  weekNumber,
  weekStart as startOfWeek,
} from '@myactivity/shared/domain/dates';
import { weeklyNotePatchSchema } from '@myactivity/shared/domain';
import { MarkdownEditor } from '@/components/MarkdownEditor';
import { InlineError, Status } from '@/components/ui/feedback';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';

export function WeeklyNoteScreen() {
  const { weekStart, type } = useLocalSearchParams<{
    weekStart: string;
    type?: string;
  }>();
  const field = type === 'review' ? 'review' : 'plan';
  const { api, user } = useAuth();
  const workspace = useWorkspace();
  const client = useQueryClient();
  const { colors } = useTheme();
  const valid =
    /^\d{4}-\d{2}-\d{2}$/.test(weekStart) &&
    startOfWeek(weekStart) === weekStart;
  const options = resourceQueries(api, user!.id).week(weekStart);
  const query = useQuery({
    ...options,
    queryFn: async () => ({
      weeklyNote: await workspace.refreshWeek(weekStart),
    }),
    enabled: valid && workspace.ready && workspace.online,
    initialData: {
      weeklyNote: workspace.weeks[weekStart] ?? emptyWeek(weekStart),
    },
  });
  useFocusEffect(
    useCallback(
      () => workspace.watchWeek(weekStart),
      [weekStart, workspace.ready],
    ),
  );
  const note = workspace.weeks[weekStart] ?? query.data?.weeklyNote;
  const syncFailures = workspace.failures.filter(
    (failure) =>
      failure.write.kind === 'week' && failure.write.week === weekStart,
  );
  const syncFailed = syncFailures.length > 0;
  const [draft, setDraft] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saved = useRef('');
  useEffect(() => {
    if (!syncFailed && note && (draft === null || draft === saved.current)) {
      const text = note[field];
      saved.current = text;
      setDraft(text);
      setPreview(!!text.trim());
    }
  }, [note, draft, field, syncFailed]);
  const dirty = draft !== null && draft !== saved.current;
  const { cancel } = useDraftGuard(dirty, busy);
  async function save() {
    const parsed = weeklyNotePatchSchema.safeParse({ [field]: draft });
    if (!parsed.success) {
      setError('Notes may contain up to 10,000 characters.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = {
        weeklyNote: await workspace.saveWeek(weekStart, parsed.data),
      };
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
            title:
              (field === 'plan' ? 'Weekly plan' : 'Weekly review') +
              ' · Week ' +
              weekNumber(weekStart),
            headerTitleStyle: { fontFamily: 'Geist_500Medium', fontSize: 15 },
            headerRight: () => (
              <View className="flex-row">
                <Button
                  variant="ghost"
                  size="icon"
                  accessibilityLabel="Edit note"
                  accessibilityState={{ selected: !preview }}
                  onPress={() => setPreview(false)}
                >
                  <Pencil
                    size={18}
                    color={
                      preview ? colors['muted-foreground'] : colors.foreground
                    }
                  />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  accessibilityLabel="Preview note"
                  accessibilityState={{ selected: preview }}
                  onPress={() => setPreview(true)}
                >
                  <Eye
                    size={18}
                    color={
                      preview ? colors.foreground : colors['muted-foreground']
                    }
                  />
                </Button>
              </View>
            ),
          }}
        />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: 20,
            paddingTop: 16,
            paddingBottom: 24,
          }}
        >
          {!workspace.online && (
            <Text className="mb-3 text-sm text-muted-foreground">
              You’re offline. Notes save here and sync when you reconnect.
            </Text>
          )}
          {query.error && (
            <InlineError
              message="Could not refresh. Your draft is still here."
              retry={() => void query.refetch()}
            />
          )}
          <MarkdownEditor
            label={field === 'plan' ? 'Weekly plan' : 'Weekly review'}
            value={draft}
            onChange={setDraft}
            preview={preview}
            setPreview={setPreview}
            disabled={busy}
            showHeader={false}
            fill
            placeholder={
              field === 'plan'
                ? 'What matters most this week?'
                : 'What went well? What will you carry into next week?'
            }
          />
          {error && <InlineError message={error} retry={() => void save()} />}
          {syncFailures.map((failure) => (
            <InlineError
              key={failure.id}
              message={failure.message}
              retry={() => void workspace.retry(failure)}
            />
          ))}
        </ScrollView>
        <EditorFooter
          onCancel={cancel}
          onSave={() => void save()}
          busy={busy}
          disabled={busy || !workspace.ready || !dirty}
          status={
            busy
              ? undefined
              : syncFailed
                ? 'Sync failed'
                : dirty
                  ? 'Unsaved'
                  : workspace.pending
                    ? 'Saved on device'
                    : 'Saved'
          }
        />
      </SafeAreaView>
    </EditorContainer>
  );
}
