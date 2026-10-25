import { useEffect, useRef, useState } from 'react';
import {
  writingContentSchema,
  writingDateSchema,
  writingTimeSchema,
  type WritingEntry,
} from '@myactivity/shared/domain';
import { getLocalWorkspace, useStore } from '@/src/store';
import { dayKey, timeKey } from '@myactivity/shared/domain/dates';

export function useWritingEditor(entry?: WritingEntry, onSaved?: () => void) {
  const account = useStore((state) => state.user!.id);
  const key = `myactivity.writing-draft:${account}:${entry?.id ?? 'new'}`;
  const initial = entry?.content ?? '';
  const [saved, setSaved] = useState(initial);
  const [savedDate, setSavedDate] = useState(entry?.date ?? dayKey());
  const [savedTime, setSavedTime] = useState(entry?.time ?? timeKey());
  const [time, setTime] = useState(() => {
    try {
      const parsed = writingTimeSchema.safeParse(
        localStorage.getItem(`${key}:time`),
      );
      if (parsed.success) return parsed.data;
    } catch {
      /* Use the entry time if browser storage is unavailable. */
    }
    return entry?.time ?? timeKey();
  });
  const [date, setDate] = useState(() => {
    try {
      const parsed = writingDateSchema.safeParse(
        localStorage.getItem(`${key}:date`),
      );
      if (parsed.success) return parsed.data;
    } catch {
      /* Use the saved entry date when browser storage is unavailable. */
    }
    return entry?.date ?? dayKey();
  });
  const [draft, setDraft] = useState(() => {
    try {
      return localStorage.getItem(key) ?? initial;
    } catch {
      return initial;
    }
  });
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const dirty = draft !== saved || date !== savedDate || time !== savedTime;
  useEffect(() => {
    try {
      if (dirty) {
        localStorage.setItem(key, draft);
        localStorage.setItem(`${key}:date`, date);
        localStorage.setItem(`${key}:time`, time);
      } else {
        localStorage.removeItem(key);
        localStorage.removeItem(`${key}:date`);
        localStorage.removeItem(`${key}:time`);
      }
    } catch {
      /* Keep the in-memory draft if browser storage is unavailable. */
    }
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [draft, date, time, dirty, key]);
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
    setError('');
    try {
      await getLocalWorkspace().saveWriting(parsed.data, entry?.id, date, time);
      const next = entry ? parsed.data : '';
      setSaved(next);
      setSavedDate(date);
      setSavedTime(time);
      setDraft(next);
      setPreview(false);
      try {
        localStorage.removeItem(key);
        localStorage.removeItem(`${key}:date`);
        localStorage.removeItem(`${key}:time`);
      } catch {
        /* Draft remains account scoped. */
      }
      onSaved?.();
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
    draft,
    setDraft,
    date,
    setDate,
    time,
    setTime,
    preview,
    setPreview,
    busy,
    dirty,
    error,
    save,
  };
}
