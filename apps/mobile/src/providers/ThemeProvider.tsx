import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  type ReactNode,
} from 'react';
import { Appearance, Platform, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Uniwind, useUniwind } from 'uniwind';
import * as SystemUI from 'expo-system-ui';
import {
  darkPalettes,
  defaultDarkPalette,
  light,
  readDarkPalette,
  type DarkPalette,
} from '@myactivity/shared/design-tokens';

type Preference = 'system' | 'light' | 'dark';
const preferenceKey = 'myactivity.theme';
const paletteKey = 'myactivity.darkPalette';
const ThemeContext = createContext({
  colors: light as Record<keyof typeof light, string>,
  dark: false,
  ready: false,
  preference: 'system' as Preference,
  setPreference: (_value: Preference) => {},
  palette: defaultDarkPalette,
  setPalette: (_value: DarkPalette) => {},
  setPreview: (_value: DarkPalette | null) => {},
});
export const useTheme = () => useContext(ThemeContext);
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { theme } = useUniwind();
  const [preference, set] = useState<Preference>('system');
  const [palette, setSavedPalette] = useState(defaultDarkPalette);
  const [preview, setPreview] = useState<DarkPalette | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    void AsyncStorage.multiGet([preferenceKey, 'todo.theme', paletteKey])
      .then((entries) => {
        if (!active) return;
        const saved = Object.fromEntries(entries);
        const value = saved[preferenceKey] ?? saved['todo.theme'];
        const next = value === 'light' || value === 'dark' ? value : 'system';
        set(next);
        setSavedPalette(readDarkPalette(saved[paletteKey]));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);
  const mode = preview ? 'dark' : preference;
  const isDark = mode === 'system' ? theme === 'dark' : mode === 'dark';
  const darkColors = darkPalettes[preview ?? palette];
  const colors = isDark ? darkColors : light;
  useLayoutEffect(() => {
    const variables = Object.fromEntries(
      Object.entries(darkColors).map(([role, color]) => [
        `--color-${role}`,
        color,
      ]),
    );
    Uniwind.updateCSSVariables('dark', variables);
  }, [darkColors]);
  useLayoutEffect(() => {
    if (Platform.OS !== 'web')
      Appearance.setColorScheme(mode === 'system' ? 'unspecified' : mode);
    Uniwind.setTheme(mode);
  }, [mode]);
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
  }, [colors.background]);
  function setPreference(value: Preference) {
    set(value);
    void AsyncStorage.setItem(preferenceKey, value).catch(() => {});
  }
  function setPalette(value: DarkPalette) {
    setSavedPalette(value);
    set('dark');
    void AsyncStorage.multiSet([
      [preferenceKey, 'dark'],
      [paletteKey, value],
    ]).catch(() => {});
  }
  return (
    <ThemeContext.Provider
      value={{
        colors,
        dark: isDark,
        ready: loaded,
        preference,
        setPreference,
        palette,
        setPalette,
        setPreview,
      }}
    >
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        {loaded ? children : null}
      </View>
    </ThemeContext.Provider>
  );
}
