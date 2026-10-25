import { useCallback, useMemo, useRef, useState } from 'react';
import {
  SectionList,
  View,
  Pressable,
  Keyboard,
  type TextInput,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ChevronDown,
  Pencil,
  Plus,
  Trash2,
  Search,
  X,
} from 'lucide-react-native';
import {
  groupWriting,
  writingDate,
  type WritingEntry,
} from '@myactivity/shared/domain';
import { WorkspaceScreen } from '@/components/WorkspaceScreen';
import { MarkdownEditor } from '@/components/MarkdownEditor';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SearchHighlight } from '@/components/SearchHighlight';
import {
  createWritingSearchIndex,
  searchWriting,
  WRITING_SEARCH_MAX_LENGTH,
  type WritingSearchResult,
} from '@myactivity/shared/domain/writing-search';
import { InlineError } from '@/components/ui/feedback';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useWorkspaceInsets } from '@/navigation/use-workspace-insets';
import { useConfirm } from '@/providers/ConfirmDialogProvider';
import { useTheme } from '@/providers/ThemeProvider';

export function WritingScreen() {
  const workspace = useWorkspace();
  const router = useRouter();
  const confirm = useConfirm();
  const { colors } = useTheme();
  const { bottomInset } = useWorkspaceInsets();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInput = useRef<TextInput>(null);
  const index = useMemo(
    () => createWritingSearchIndex(workspace.writing),
    [workspace.writing],
  );
  const results = useMemo(() => searchWriting(index, query), [index, query]);
  const matches = useMemo(
    () => new Map(results.map((result) => [result.entry.id, result])),
    [results],
  );
  const searching = !!query.trim();
  useFocusEffect(
    useCallback(() => workspace.watchWriting(), [workspace.ready]),
  );
  const add = () =>
    router.push({ pathname: '/writing/[id]', params: { id: 'new' } });
  function remove(entry: WritingEntry) {
    confirm({
      title: 'Delete this thought?',
      message: 'This entry will be permanently removed from your writing.',
      icon: 'delete',
      confirmLabel: 'Delete thought',
      cancelLabel: 'Keep thought',
      onConfirm: () => {
        setDeleting(true);
        setError(null);
        void workspace
          .deleteWriting(entry.id)
          .catch((error) =>
            setError(
              error instanceof Error
                ? error.message
                : 'Could not delete this thought.',
            ),
          )
          .finally(() => setDeleting(false));
      },
    });
  }
  return (
    <WorkspaceScreen
      title="Writing"
      capture={false}
      resourceName="thoughts"
      actions={
        <>
          <Button
            variant="ghost"
            size="icon"
            accessibilityLabel={searchOpen ? 'Close search' : 'Search writing'}
            accessibilityState={{ expanded: searchOpen }}
            onPress={() => {
              setSearchOpen(!searchOpen);
              if (searchOpen) Keyboard.dismiss();
            }}
          >
            <Search
              size={20}
              color={
                query.trim()
                  ? colors['primary-text']
                  : colors['muted-foreground']
              }
            />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            accessibilityLabel="Write a thought"
            disabled={!workspace.ready}
            onPress={add}
          >
            <Plus size={22} color={colors.foreground} />
          </Button>
        </>
      }
    >
      {(searchOpen || searching) && (
        <View className="px-5 pt-3 pb-2">
          {searchOpen && (
            <View className="relative">
              <Input
                ref={searchInput}
                autoFocus
                value={query}
                onChangeText={setQuery}
                accessibilityLabel="Search writing"
                placeholder="Search writing…"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                onSubmitEditing={() => {
                  setSearchOpen(false);
                  Keyboard.dismiss();
                }}
                maxLength={WRITING_SEARCH_MAX_LENGTH}
                className="pl-10 pr-12"
              />
              <View pointerEvents="none" className="absolute left-3 top-4">
                <Search size={18} color={colors['muted-foreground']} />
              </View>
              {!!query && (
                <Button
                  variant="ghost"
                  size="icon"
                  accessibilityLabel="Clear search"
                  className="absolute right-0.5 top-0.5 size-11"
                  onPress={() => {
                    setQuery('');
                    searchInput.current?.focus();
                  }}
                >
                  <X size={18} color={colors['muted-foreground']} />
                </Button>
              )}
            </View>
          )}
          {searching && (
            <Text
              accessibilityLiveRegion="polite"
              className="mt-3 text-xs text-muted-foreground"
            >
              {results.length} matching{' '}
              {results.length === 1 ? 'entry' : 'entries'} for “{query.trim()}”
            </Text>
          )}
        </View>
      )}
      <SectionList
        sections={
          searching
            ? [{ title: '', data: results.map((result) => result.entry) }]
            : groupWriting(workspace.writing).map((group) => ({
                title: group.label,
                data: group.entries,
              }))
        }
        keyExtractor={(entry) => entry.id}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: bottomInset + 24,
        }}
        refreshing={workspace.loading}
        onRefresh={() => void workspace.refresh()}
        ListHeaderComponent={
          <View className="gap-3">
            {error && <InlineError message={error} />}
            {workspace.failures
              .filter(
                (failure) =>
                  failure.write.kind === 'writing' && failure.write.after,
              )
              .map((failure) => (
                <View
                  key={failure.id}
                  className="gap-2 border-b border-border py-3"
                >
                  <Text className="text-sm text-muted-foreground">
                    Your unsynced draft
                  </Text>
                  <Text className="text-sm leading-6">
                    {failure.write.kind === 'writing'
                      ? failure.write.after?.content
                      : ''}
                  </Text>
                </View>
              ))}
          </View>
        }
        renderSectionHeader={({ section }) =>
          section.title ? (
            <Text
              role="heading"
              className="mb-2 mt-5 font-medium text-xs text-muted-foreground"
            >
              {section.title}
            </Text>
          ) : null
        }
        renderItem={({ item }) => (
          <WritingRow
            entry={item}
            match={searching ? matches.get(item.id) : undefined}
            disabled={deleting}
            onEdit={() =>
              router.push({
                pathname: '/writing/[id]',
                params: { id: item.id },
              })
            }
            onDelete={() => remove(item)}
          />
        )}
        ListEmptyComponent={
          <Text className="py-10 text-sm leading-6 text-muted-foreground">
            {!workspace.writingReady && workspace.online && !workspace.error
              ? 'Loading your writing…'
              : searching
                ? 'No matching entries. Try a different word.'
                : 'Your thoughts will collect here, one at a time.'}
          </Text>
        }
      />
    </WorkspaceScreen>
  );
}

function WritingRow({
  entry,
  disabled,
  onEdit,
  onDelete,
  match,
}: {
  entry: WritingEntry;
  disabled: boolean;
  onEdit: () => void;
  onDelete: () => void;
  match?: WritingSearchResult;
}) {
  const [expanded, setExpanded] = useState(false);
  const { colors } = useTheme();
  return (
    <View className="border-b border-border py-2">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${writingDate(entry.date, entry.time)}. ${entry.content.split('\n')[0]}`}
        accessibilityState={{ expanded }}
        className="min-h-14 flex-row items-start gap-3 py-2"
        onPress={() => setExpanded(!expanded)}
      >
        <View className="min-w-0 flex-1">
          <Text className="text-xs text-muted-foreground">
            <SearchHighlight
              text={writingDate(entry.date, entry.time)}
              words={match?.matchedWords ?? []}
            />
          </Text>
          {!expanded && (
            <Text
              numberOfLines={match ? 3 : 2}
              className="mt-1 text-base leading-6"
            >
              {match ? (
                <SearchHighlight
                  text={match.excerpt}
                  words={match.matchedWords}
                />
              ) : (
                entry.content.split('\n').find((line) => line.trim())
              )}
            </Text>
          )}
        </View>
        <ChevronDown
          size={18}
          color={colors['muted-foreground']}
          style={{
            marginTop: 4,
            transform: [{ rotate: expanded ? '180deg' : '0deg' }],
          }}
        />
      </Pressable>
      {expanded && (
        <View className="gap-3 pb-3 pt-2">
          <MarkdownEditor
            value={entry.content}
            onChange={() => {}}
            preview
            setPreview={() => {}}
            label="Thought"
            disabled
            showHeader={false}
            highlightWords={match?.matchedWords}
          />
          <View className="flex-row items-center justify-end gap-1">
            {entry.updatedAt !== entry.createdAt && (
              <Text className="mr-auto text-xs text-muted-foreground">
                Edited
              </Text>
            )}
            <Button variant="ghost" disabled={disabled} onPress={onEdit}>
              <Pencil size={16} color={colors.foreground} />
              <Text>Edit</Text>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              accessibilityLabel="Delete thought"
              disabled={disabled}
              onPress={onDelete}
            >
              <Trash2 size={18} color={colors['muted-foreground']} />
            </Button>
          </View>
        </View>
      )}
    </View>
  );
}
