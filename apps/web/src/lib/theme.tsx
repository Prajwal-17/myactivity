import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  darkPalettes,
  defaultDarkPalette,
  light,
  readDarkPalette,
  type DarkPalette,
} from '@myactivity/shared/design-tokens';

// Read the legacy key once while existing installations move to the new name.
// The same key is applied before paint by the inline theme script in index.html.
export const themeStorageKey = 'myactivity-theme';
const paletteStorageKey = 'myactivity-dark-palette';

export type ThemePreference = 'light' | 'dark';
let memoryPreference: ThemePreference = 'dark';
let memoryPalette = defaultDarkPalette;
const changeEvent = 'myactivity-theme-change';

function getPreference(): ThemePreference {
  try {
    const saved =
      localStorage.getItem(themeStorageKey) ??
      localStorage.getItem('todo-theme');
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  } catch {
    return memoryPreference;
  }
}

function getPalette(): DarkPalette {
  try {
    return readDarkPalette(localStorage.getItem(paletteStorageKey));
  } catch {
    return memoryPalette;
  }
}

function subscribe(listener: () => void) {
  const sync = (event: StorageEvent) => {
    if (
      event.key === themeStorageKey ||
      event.key === paletteStorageKey ||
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

function setPreference(next: ThemePreference, palette?: DarkPalette) {
  memoryPreference = next;
  if (palette) memoryPalette = palette;
  try {
    if (palette) localStorage.setItem(paletteStorageKey, palette);
    localStorage.setItem(themeStorageKey, next);
  } catch {
    /* Keep this session's preference. */
  }
  window.dispatchEvent(new Event(changeEvent));
}

const serverPreference = (): ThemePreference => 'dark';
const serverPalette = () => defaultDarkPalette;
const ThemeContext = createContext({
  preference: 'dark' as ThemePreference,
  mode: 'dark' as ThemePreference,
  setPreference,
  palette: defaultDarkPalette,
  setPreview: (_value: DarkPalette | null) => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const preference = useSyncExternalStore(
    subscribe,
    getPreference,
    serverPreference,
  );
  const palette = useSyncExternalStore(subscribe, getPalette, serverPalette);
  const [preview, setPreview] = useState<DarkPalette | null>(null);
  const mode = preview ? 'dark' : preference;
  const activePalette = preview ?? palette;

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', mode === 'dark');
    root.dataset.palette = activePalette;
    root.style.colorScheme = mode;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute(
        'content',
        mode === 'dark'
          ? darkPalettes[activePalette].background
          : light.background,
      );
  }, [mode, activePalette]);
  return (
    <ThemeContext.Provider
      value={{ preference, setPreference, palette, setPreview, mode }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
