import {
  createContext,
  useContext,
  useLayoutEffect,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { dark, light } from '@myactivity/shared/design-tokens';
import { useRouterState } from '@tanstack/react-router';

// Read the legacy key once while existing installations move to the new name.
// The same key is applied before paint by the inline theme script in index.html.
export const themeStorageKey = 'myactivity-theme';

export type ThemePreference = 'system' | 'light' | 'dark';
type ThemeMode = 'light' | 'dark';
let memoryPreference: ThemePreference = 'system';
let storageUnavailable = false;
const changeEvent = 'myactivity-theme-change';

function getPreference(): ThemePreference {
  if (storageUnavailable) return memoryPreference;
  try {
    const saved =
      localStorage.getItem(themeStorageKey) ??
      localStorage.getItem('todo-theme');
    return saved === 'light' || saved === 'dark' || saved === 'system'
      ? saved
      : 'system';
  } catch {
    return memoryPreference;
  }
}

function subscribe(listener: () => void) {
  const sync = (event: StorageEvent) => {
    if (
      event.key === themeStorageKey ||
      event.key === 'todo-theme' ||
      event.key === null
    )
      listener();
  };
  window.addEventListener('storage', sync);
  window.addEventListener(changeEvent, listener);
  return () => {
    window.removeEventListener('storage', sync);
    window.removeEventListener(changeEvent, listener);
  };
}

function setPreference(next: ThemePreference) {
  memoryPreference = next;
  try {
    localStorage.setItem(themeStorageKey, next);
  } catch {
    storageUnavailable = true;
    /* Keep this session's preference. */
  }
  window.dispatchEvent(new Event(changeEvent));
}

const serverPreference = (): ThemePreference => 'system';
const subscribeSystem = (listener: () => void) => {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
};
const getSystemMode = (): ThemeMode =>
  window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
const serverMode = (): ThemeMode => 'dark';
const ThemeContext = createContext({
  preference: 'system' as ThemePreference,
  mode: 'dark' as ThemeMode,
  setPreference,
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const preference = useSyncExternalStore(
    subscribe,
    getPreference,
    serverPreference,
  );
  const systemMode = useSyncExternalStore(
    subscribeSystem,
    getSystemMode,
    serverMode,
  );
  const mode = preference === 'system' ? systemMode : preference;
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const planner = /^\/(today|inbox|someday|week|projects|account)(?:\/|$)/.test(
    pathname,
  );

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', mode === 'dark');
    root.style.colorScheme = mode;
    root.toggleAttribute('data-planner-theme', planner);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute(
        'content',
        planner
          ? mode === 'dark'
            ? '#1c222b'
            : '#ffffff'
          : mode === 'dark'
            ? dark.background
            : light.background,
      );
  }, [mode, planner]);
  return (
    <ThemeContext.Provider value={{ preference, setPreference, mode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
