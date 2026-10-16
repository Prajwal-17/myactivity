/** Covers credential reads and both session requests, including SDK calls that
 * can stall before fetch itself receives its abort signal. */
export async function sessionDeadline<T>(
  read: (signal: AbortSignal) => Promise<T>,
  milliseconds = 15_000,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout>;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(
        new Error('Could not connect. Check your connection and try again.'),
      );
    }, milliseconds);
  });
  try {
    return await Promise.race([read(controller.signal), deadline]);
  } finally {
    clearTimeout(timer!);
  }
}
