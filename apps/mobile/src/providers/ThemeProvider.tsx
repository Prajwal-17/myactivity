import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { Appearance, Platform, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Uniwind, useUniwind } from 'uniwind';
import * as SystemUI from 'expo-system-ui';
import { dark, light } from '@myactivity/shared/design-tokens';

type Preference = 'system' | 'light' | 'dark';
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
    void AsyncStorage.getItem('myactivity.theme')
      .then((value) => value ?? AsyncStorage.getItem('todo.theme'))
      .then((value) => {
        if (!active) return;
        const next = value === 'light' || value === 'dark' ? value : 'system';
        if (Platform.OS !== 'web')
          Appearance.setColorScheme(next === 'system' ? 'unspecified' : next);
        Uniwind.setTheme(next);
        set(next);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);
  const isDark = theme === 'dark';
  const colors = isDark ? dark : light;
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
  }, [colors.background]);
  function setPreference(value: Preference) {
    if (Platform.OS !== 'web')
      Appearance.setColorScheme(value === 'system' ? 'unspecified' : value);
    Uniwind.setTheme(value);
    set(value);
    void AsyncStorage.setItem('myactivity.theme', value).catch(() => {});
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
