import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

// Read the legacy key once while existing installations move to the new name.
// The same key is applied before paint by the inline theme script in index.html.
export const themeStorageKey = 'myactivity-theme';
const storageKey = themeStorageKey;

export type ThemePreference = 'light' | 'dark';
let memoryPreference: ThemePreference = 'dark';
const changeEvent = 'myactivity-theme-change';

function getPreference(): ThemePreference {
  try {
    const saved =
      localStorage.getItem(storageKey) ?? localStorage.getItem('todo-theme');
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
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

const serverPreference = (): ThemePreference => 'dark';
const ThemeContext = createContext({
  preference: 'dark' as ThemePreference,
  setPreference,
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const preference = useSyncExternalStore(
    subscribe,
    getPreference,
    serverPreference,
  );
  useEffect(() => {
    const dark = preference === 'dark';
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.style.colorScheme = preference;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', dark ? '#131314' : '#ffffff');
  }, [preference]);
  return (
    <ThemeContext.Provider value={{ preference, setPreference }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
