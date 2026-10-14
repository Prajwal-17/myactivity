import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { Appearance, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Uniwind } from 'uniwind';
import { dark, light } from '@todo/design-tokens';

type Preference = 'system' | 'light' | 'dark';
const ThemeContext = createContext({
  colors: light as Record<keyof typeof light, string>,
  dark: false,
  preference: 'system' as Preference,
  setPreference: (_value: Preference) => {},
});
export const useTheme = () => useContext(ThemeContext);
export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, set] = useState<Preference>('system');
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    void AsyncStorage.getItem('todo.theme')
      .then((value) => {
        if (value === 'light' || value === 'dark') set(value);
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);
  const isDark =
    preference === 'dark' || (preference === 'system' && system === 'dark');
  useEffect(() => {
    Uniwind.setTheme(preference);
    Appearance.setColorScheme(
      preference === 'system' ? 'unspecified' : preference,
    );
  }, [preference]);
  function setPreference(value: Preference) {
    set(value);
    void AsyncStorage.setItem('todo.theme', value).catch(() => {});
  }
  return (
    <ThemeContext.Provider
      value={{
        colors: isDark ? dark : light,
        dark: isDark,
        preference,
        setPreference,
      }}
    >
      {loaded ? children : null}
    </ThemeContext.Provider>
  );
}
