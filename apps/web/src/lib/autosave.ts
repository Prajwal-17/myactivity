// Each write puts the latest edit into the workspace's durable local outbox.
export function createAutosave<T>(
  write: (value: T) => Promise<boolean>,
  onResult?: (saved: boolean, retry: () => Promise<boolean>) => void,
) {
  let pending: { value: T } | undefined;
  let writing: Promise<boolean> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let deadline: ReturnType<typeof setTimeout> | undefined;

  function clearTimers() {
    clearTimeout(timer);
    clearTimeout(deadline);
    deadline = undefined;
  }

  async function drain() {
    try {
      while (pending) {
        const edit = pending;
        let saved = false;
        try {
          saved = await write(edit.value);
        } catch {
          // Keep the edit queued in this editor for Retry.
        }
        if (pending !== edit) continue;
        onResult?.(saved, flush);
        if (saved) pending = undefined;
        clearTimers();
        return saved;
      }
      return true;
    } finally {
      writing = undefined;
    }
  }

  function flush() {
    clearTimers();
    if (!pending) return writing ?? Promise.resolve(true);
    return (writing ??= Promise.resolve().then(drain));
  }

  return {
    update(value: T) {
      pending = { value };
      clearTimeout(timer);
      timer = setTimeout(() => void flush(), 400);
      deadline ??= setTimeout(() => void flush(), 2000);
    },
    flush,
    discard() {
      pending = undefined;
      clearTimers();
      return writing;
    },
  };
}
