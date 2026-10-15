/** Browser, root URL listener, and callback screen share one grant exchange. */
export function createAuthCompletion<T>(dependencies: {
  pendingState: () => Promise<string | null>;
  exchange: (grant: string, state: string) => Promise<T>;
}) {
  let completed:
    | { state: string; grant: string; result: Promise<T> }
    | undefined;
  let generation = 0;
  const waiters = new Map<
    string,
    Set<(result: Promise<T> | undefined) => void>
  >();
  return {
    resultFor(state: string) {
      return completed?.state === state ? completed.result : undefined;
    },
    reset() {
      completed = undefined;
      generation++;
      for (const listeners of waiters.values())
        for (const resolve of listeners) resolve(undefined);
      waiters.clear();
    },
    waitForResult(state: string, milliseconds: number): Promise<T | undefined> {
      if (completed?.state === state) return completed.result;
      return new Promise((resolve, reject) => {
        const listeners = waiters.get(state) ?? new Set();
        const finish = (result: Promise<T> | undefined) => {
          clearTimeout(timer);
          listeners.delete(finish);
          if (!listeners.size) waiters.delete(state);
          if (result) result.then(resolve, reject);
          else resolve(undefined);
        };
        const timer = setTimeout(() => finish(undefined), milliseconds);
        listeners.add(finish);
        waiters.set(state, listeners);
      });
    },
    async complete(
      this: void,
      state: string | undefined,
      grant: string | undefined,
      error?: string,
    ) {
      if (
        state &&
        grant &&
        !error &&
        completed?.state === state &&
        completed.grant === grant
      )
        return completed.result;
      const current = generation;
      if (
        !state ||
        state !== (await dependencies.pendingState()) ||
        current !== generation
      )
        throw new Error(
          'Sign-in response could not be verified. Start a new sign-in.',
        );
      if (error)
        throw new Error(
          error === 'access_denied'
            ? 'Google sign-in was cancelled.'
            : 'This Google account could not sign in.',
        );
      if (!grant)
        throw new Error('The sign-in link expired. Start a new sign-in.');
      if (completed?.state === state && completed.grant === grant)
        return completed.result;
      const result = dependencies.exchange(grant, state);
      completed = { state, grant, result };
      for (const resolve of waiters.get(state) ?? []) resolve(result);
      return result;
    },
  };
}
