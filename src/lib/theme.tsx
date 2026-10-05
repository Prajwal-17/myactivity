'use client';

import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { themeStorageKey as storageKey } from './theme-script';

export type ThemePreference = 'light' | 'dark' | 'system';
let memoryPreference: ThemePreference = 'system';
const changeEvent = 'todo-theme-change';

function getPreference(): ThemePreference {
  try {
    const saved = localStorage.getItem(storageKey);
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  } catch {
    return memoryPreference;
  }
}

function subscribe(listener: () => void) {
  const sync = (event: StorageEvent) => {
    if (event.key === storageKey || event.key === null) listener();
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
    localStorage.setItem(storageKey, next);
  } catch {
    /* Keep this session's preference. */
  }
  window.dispatchEvent(new Event(changeEvent));
}

const serverPreference = (): ThemePreference => 'system';
const ThemeContext = createContext({
  preference: 'system' as ThemePreference,
  setPreference,
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const preference = useSyncExternalStore(
    subscribe,
    getPreference,
    serverPreference,
  );
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      // Read the current preference even on the first hydration effect.
      const current = getPreference();
      const dark =
        current === 'dark' || (current === 'system' && media.matches);
      document.documentElement.classList.toggle('dark', dark);
      document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', dark ? '#151512' : '#f7f7f5');
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [preference]);
  return (
    <ThemeContext.Provider value={{ preference, setPreference }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
