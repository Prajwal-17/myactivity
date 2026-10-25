import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  writingContentSchema,
  writingDateSchema,
  writingTimeSchema,
} from '@myactivity/shared/domain';
import { dayKey, timeKey } from '@myactivity/shared/domain/dates';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useDraftGuard } from '@/lib/use-draft-guard';

export function useWritingEditor(id: string) {
  const workspace = useWorkspace();
  const router = useRouter();
  const isNew = id === 'new';
  const entry = workspace.writing.find((item) => item.id === id);
  const [draft, setDraft] = useState<string | null>(isNew ? '' : null);
  const [date, setDate] = useState(dayKey);
  const [savedDate, setSavedDate] = useState(dayKey);
  const [time, setTime] = useState(timeKey);
  const [savedTime, setSavedTime] = useState(timeKey);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saved = useRef('');
  const submitting = useRef(false);
  useFocusEffect(
    useCallback(() => workspace.watchWriting(), [workspace.ready]),
  );
  useEffect(() => {
    if (draft === null && entry) {
      saved.current = entry.content;
      setDraft(entry.content);
      setDate(entry.date);
      setSavedDate(entry.date);
      setTime(entry.time);
      setSavedTime(entry.time);
    }
  }, [draft, entry]);
  const dirty =
    draft !== null &&
    (draft !== saved.current || date !== savedDate || time !== savedTime);
  const guard = useDraftGuard(dirty, busy, '/(tabs)/writing');
  async function save() {
    if (submitting.current) return;
    const parsed = writingContentSchema.safeParse(draft);
    if (!parsed.success) {
      setError('Write between 1 and 10,000 characters.');
      return;
    }
    if (!writingDateSchema.safeParse(date).success) {
      setError('Choose a valid date for this thought.');
      return;
    }
    if (!writingTimeSchema.safeParse(time).success) {
      setError('Choose a valid time for this thought.');
      return;
    }
    submitting.current = true;
    setBusy(true);
    setError(null);
    try {
      await workspace.saveWriting(
        parsed.data,
        isNew ? undefined : id,
        date,
        time,
      );
      saved.current = parsed.data;
      setSavedDate(date);
      setSavedTime(time);
      guard.finish(() => {
        if (router.canGoBack()) router.back();
        else router.replace('/(tabs)/writing');
      });
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Could not save. Your draft is still here.',
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  return {
    workspace,
    entry,
    isNew,
    draft,
    setDraft,
    date,
    setDate,
    time,
    setTime,
    preview,
    setPreview,
    dirty,
    busy,
    error,
    save,
    cancel: guard.cancel,
  };
}
