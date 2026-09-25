'use client';
/* eslint-disable jsx-a11y/prefer-tag-over-role -- The preview contains native links and switches to a textarea when activated. */
import { TaskText } from './task-text';
import { taskLinks } from '@/lib/task-links';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

type Props = Omit<
  React.TextareaHTMLAttributes<HTMLTextAreaElement>,
  'onChange'
> & {
  linkPreview?: boolean;
  value: string;
  onCommit: (value: string) => void;
  enterSaves?: boolean;
  clearAfterSave?: boolean;
  onPasteTasks?: (text: string) => boolean;
};
export function TaskEditor({
  value,
  linkPreview = false,
  onCommit,
  enterSaves = true,
  clearAfterSave = false,
  onKeyDown,
  onPasteTasks,
  onPaste,
  ...props
}: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value),
    [source, setSource] = useState(value);
  const ref = useRef<HTMLTextAreaElement>(null),
    caret = useRef<number | null>(null),
    latest = useRef(value),
    saved = useRef(value),
    commitRef = useRef(onCommit);
  useLayoutEffect(() => {
    if (caret.current !== null && ref.current) {
      ref.current.setSelectionRange(caret.current, caret.current);
      caret.current = null;
    }
  }, [draft]);
  useEffect(() => {
    commitRef.current = onCommit;
  }, [onCommit]);
  useEffect(() => {
    saved.current = value;
  }, [value]);
  if (source !== value) {
    setSource(value);
    setDraft(value);
  }
  useEffect(() => {
    latest.current = draft;
    if (ref.current) {
      ref.current.style.height = '0px';
      ref.current.style.height = ref.current.scrollHeight + 'px';
    }
    if (draft === value) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [draft, value, editing]);
  useEffect(
    () => () => {
      if (
        latest.current !== saved.current &&
        (!clearAfterSave || latest.current.trim())
      )
        commitRef.current(latest.current);
    },
    [clearAfterSave],
  );
  useEffect(() => {
    const commitBeforeSleep = () => {
      if (
        document.visibilityState === 'hidden' &&
        document.activeElement === ref.current
      )
        ref.current?.blur();
    };
    document.addEventListener('visibilitychange', commitBeforeSleep);
    return () =>
      document.removeEventListener('visibilitychange', commitBeforeSleep);
  }, []);
  useEffect(() => {
    if (editing) ref.current?.focus();
  }, [editing]);
  function save() {
    const text = clearAfterSave ? draft.trim() : draft;
    if (text !== saved.current && (!clearAfterSave || text)) {
      saved.current = text;
      onCommit(text);
    }
    if (clearAfterSave) {
      latest.current = '';
      saved.current = '';
      setDraft('');
    }
  }
  if (linkPreview && !editing && taskLinks(draft).some((part) => part.href))
    return (
      <div
        className={`${props.className ?? ''} linked-editor`}
        role="button"
        aria-label={props['aria-label']}
        tabIndex={0}
        onClick={() => setEditing(true)}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            setEditing(true);
          }
        }}
      >
        <TaskText text={draft} />
      </div>
    );
  return (
    <textarea
      {...props}
      data-task-composer={clearAfterSave ? 'true' : undefined}
      ref={ref}
      rows={1}
      value={draft}
      onChange={(e) => {
        latest.current = e.target.value;
        setDraft(e.target.value);
      }}
      onBlur={() => {
        save();
        setEditing(false);
      }}
      onPaste={(e) => {
        const text = e.clipboardData.getData('text/plain');
        if (
          onPasteTasks &&
          !draft.trim() &&
          text.trim() &&
          !e.clipboardData.files.length
        ) {
          e.preventDefault();
          onPasteTasks(text);
          return;
        }
        onPaste?.(e);
      }}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          const el = e.currentTarget,
            start = el.selectionStart;
          const next =
            draft.slice(0, start) + '\n' + draft.slice(el.selectionEnd);
          latest.current = next;
          caret.current = start + 1;
          setDraft(next);
        } else if (e.key === 'Enter' && enterSaves && !e.shiftKey) {
          e.preventDefault();
          save();
          if (!clearAfterSave) e.currentTarget.blur();
        }
        onKeyDown?.(e);
      }}
    />
  );
}
