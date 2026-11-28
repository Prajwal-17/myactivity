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
import { dark, light } from '@myactivity/shared/design-tokens';

type Preference = 'system' | 'light' | 'dark';
const preferenceKey = 'myactivity.theme';
const ThemeContext = createContext({
  colors: light as Record<keyof typeof light, string>,
  dark: false,
  ready: false,
  preference: 'system' as Preference,
  setPreference: (_value: Preference) => {},
});
export const useTheme = () => useContext(ThemeContext);
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { theme } = useUniwind();
  const [preference, set] = useState<Preference>('system');
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    void AsyncStorage.multiGet([preferenceKey, 'todo.theme'])
      .then((entries) => {
        if (!active) return;
        const saved = Object.fromEntries(entries);
        const value = saved[preferenceKey] ?? saved['todo.theme'];
        set(value === 'light' || value === 'dark' ? value : 'system');
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);
  const isDark =
    preference === 'system' ? theme === 'dark' : preference === 'dark';
  const colors = isDark ? dark : light;
  useLayoutEffect(() => {
    const variables = Object.fromEntries(
      Object.entries(dark).map(([role, color]) => [`--color-${role}`, color]),
    );
    Uniwind.updateCSSVariables('dark', variables);
  }, []);
  useLayoutEffect(() => {
    if (Platform.OS !== 'web')
      Appearance.setColorScheme(
        preference === 'system' ? 'unspecified' : preference,
      );
    Uniwind.setTheme(preference);
  }, [preference]);
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
  }, [colors.background]);
  function setPreference(value: Preference) {
    set(value);
    void AsyncStorage.setItem(preferenceKey, value).catch(() => {});
  }
  return (
    <ThemeContext.Provider
      value={{
        colors,
        dark: isDark,
        ready: loaded,
        preference,
        setPreference,
      }}
    >
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        {loaded ? children : null}
      </View>
    </ThemeContext.Provider>
  );
}
