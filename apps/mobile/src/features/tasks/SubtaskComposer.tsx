import { MAX_TASK_TITLE_LENGTH } from '@myactivity/shared/domain/constants';
import { useEffect, useRef, useState } from 'react';
import { View, type TextInputInstance } from 'react-native';
import * as Crypto from 'expo-crypto';
import { Check, Plus, X } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { InlineError } from '@/components/ui/feedback';
import { useTheme } from '@/providers/ThemeProvider';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { saveTask } from './save-task';

/** The same inline, repeatable capture pattern used beneath web task rows. */
export function SubtaskComposer({
  parentId,
  parentTitle,
  disabled = false,
  onClose,
  onDirtyChange,
  onBusyChange,
}: {
  parentId: string;
  parentTitle: string;
  disabled?: boolean;
  onClose: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const workspace = useWorkspace();
  const { colors } = useTheme();
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<TextInputInstance>(null);
  const pending = useRef(false);
  const restoreFocus = useRef(false);
  const id = useRef(Crypto.randomUUID());
  useEffect(() => {
    onDirtyChange?.(!!title.trim());
  }, [title, onDirtyChange]);
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);
  useEffect(() => {
    if (busy || !restoreFocus.current) return;
    restoreFocus.current = false;
    const frame = requestAnimationFrame(() => input.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [busy, title]);
  useEffect(
    () => () => {
      onDirtyChange?.(false);
      onBusyChange?.(false);
    },
    [onDirtyChange, onBusyChange],
  );

  async function add() {
    if (pending.current || disabled || !title.trim()) return;
    if (!workspace.ready) {
      setError('Reconnect to add this subtask. Your draft is still here.');
      return;
    }
    pending.current = true;
    setBusy(true);
    setError(null);
    try {
      const failed = workspace.failures.find(
        (failure) =>
          failure.write.kind === 'workspace' &&
          failure.write.change.tasks.some((task) => task.id === id.current),
      );
      const saved = failed
        ? await workspace.retry(failed)
        : await workspace.commit((previous) => {
            const parent = previous.tasks.find((task) => task.id === parentId);
            if (!parent)
              throw new Error('This parent task is no longer available.');
            return saveTask(previous, {
              id: id.current,
              title: title.trim(),
              notes: '',
              parentId,
              projectId: parent.projectId,
              date: null,
              time: null,
              completedAt: null,
              done: false,
              createdAt: Date.now(),
              position: parent.subtasks.length,
              subtasks: [],
            });
          });
      if (saved) {
        setTitle('');
        id.current = Crypto.randomUUID();
        restoreFocus.current = true;
      } else {
        setError('Could not add subtask. Your draft is still here.');
      }
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'Could not add subtask. Please retry.',
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <View>
      <View
        className="min-h-12 flex-row items-center border-b border-border"
        style={{
          borderBottomColor: focused ? colors['primary-text'] : colors.border,
        }}
      >
        <View className="size-12 items-center justify-center">
          <Plus size={16} color={colors['muted-foreground']} />
        </View>
        <Input
          ref={input}
          autoFocus
          value={title}
          onChangeText={setTitle}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          editable={!busy && !disabled}
          accessibilityLabel={'New subtask for ' + parentTitle}
          placeholder="Add a subtask…"
          maxLength={MAX_TASK_TITLE_LENGTH}
          returnKeyType="done"
          submitBehavior="submit"
          onSubmitEditing={() => void add()}
          onKeyPress={(event) => {
            if (event.nativeEvent.key === 'Escape' && !busy) onClose();
          }}
          className="min-w-0 flex-1 border-0 bg-transparent px-0 text-base focus-visible:ring-0"
        />
        <Button
          variant="ghost"
          size="icon"
          disabled={busy || disabled || !title.trim() || !workspace.ready}
          accessibilityLabel={busy ? 'Adding subtask' : 'Add subtask'}
          accessibilityState={{ busy }}
          onPress={() => void add()}
        >
          <Check size={18} color={colors['primary-text']} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          disabled={busy}
          accessibilityLabel="Close subtask entry"
          onPress={onClose}
        >
          <X size={16} color={colors['muted-foreground']} />
        </Button>
      </View>
      {error && <InlineError message={error} retry={() => void add()} />}
    </View>
  );
}
