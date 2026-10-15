export type AccountSession = {
  userId: string;
  assertActive: () => void;
  headers: () => Promise<Record<string, string>>;
};

/** A secure-store read can span an account switch; validate on both sides. */
export function createAccountSession(
  userId: string,
  readHeaders: () => Promise<Record<string, string>>,
  isCurrent: () => boolean,
): AccountSession {
  function assertActive() {
    if (!isCurrent())
      throw new Error('The account changed. This operation was stopped.');
  }
  return {
    userId,
    assertActive,
    headers: async () => {
      assertActive();
      const headers = await readHeaders();
      assertActive();
      return headers;
    },
  };
}

/** Ties a system picker or file transfer to one mounted editor and account. */
export class OperationLifetime {
  private active = true;
  private cleanups = new Set<() => void>();
  constructor(private assertAccount: () => void) {}
  assertActive = () => {
    if (!this.active) throw new Error('This operation was canceled.');
    this.assertAccount();
  };
  isActive = () => {
    try {
      this.assertActive();
      return true;
    } catch {
      return false;
    }
  };
  register(cancel: () => void) {
    this.assertActive();
    this.cleanups.add(cancel);
    return () => {
      this.cleanups.delete(cancel);
    };
  }
  cancel() {
    this.active = false;
    for (const cleanup of this.cleanups) cleanup();
    this.cleanups.clear();
  }
}
