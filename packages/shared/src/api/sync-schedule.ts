/** No timers while hidden/offline. Focus and reconnect coalesce with active sync. */
export function createSyncSchedule(
  sync: () => Promise<void>,
  interval = 60_000,
) {
  let active = false;
  let online = false;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  let requested = false;
  let lastRun = 0;
  async function run() {
    clearTimeout(timer);
    if (stopped || !active || !online) return;
    if (running) {
      requested = true;
      return;
    }
    running = true;
    lastRun = Date.now();
    try {
      await sync();
    } finally {
      running = false;
      if (!stopped && active && online)
        timer = setTimeout(
          () => {
            void run();
          },
          requested ? 1000 : interval,
        );
      requested = false;
    }
  }
  return {
    setState(nextActive: boolean, nextOnline: boolean) {
      const reconnected = !online && nextOnline;
      const resumed = (!active && nextActive) || (!online && nextOnline);
      active = nextActive;
      online = nextOnline;
      clearTimeout(timer);
      if (!active || !online || stopped) return;
      if (reconnected || (resumed && Date.now() - lastRun > 15_000)) void run();
      else if (!running)
        timer = setTimeout(
          () => {
            void run();
          },
          Math.max(0, interval - (Date.now() - lastRun)),
        );
    },
    request() {
      void run();
    },
    stop() {
      stopped = true;
      clearTimeout(timer);
    },
  };
}
