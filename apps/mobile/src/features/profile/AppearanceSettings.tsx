import { Pressable, View } from 'react-native';
import { Check, MonitorSmartphone, Moon, Sun } from 'lucide-react-native';
import { useTheme } from '@/providers/ThemeProvider';
import { Text } from '@/components/ui/text';
import { DarkPalettePicker } from './DarkPalettePicker';

const options = [
  { value: 'system', label: 'Use device setting', icon: MonitorSmartphone },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
] as const;

export function AppearanceSettings() {
  const { colors, preference, setPreference } = useTheme();
  return (
    <View className="gap-3 border-t border-border py-6">
      <Text className="font-medium text-base">Appearance</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Appearance">
        {options.map(({ value, label, icon: Icon }) => {
          const selected = preference === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ checked: selected }}
              aria-checked={selected}
              onPress={() => setPreference(value)}
              className="min-h-14 flex-row items-center gap-3 rounded-lg px-3 py-2"
              style={({ pressed }) => ({
                backgroundColor: pressed ? colors.accent : 'transparent',
              })}
            >
              <View className="size-9 items-center justify-center rounded-lg bg-secondary">
                <Icon
                  size={19}
                  strokeWidth={1.7}
                  color={
                    selected
                      ? colors['primary-text']
                      : colors['muted-foreground']
                  }
                />
              </View>
              <Text className="min-w-0 flex-1 text-sm">{label}</Text>
              <View
                className={
                  selected
                    ? 'size-5 items-center justify-center rounded-full bg-primary'
                    : 'size-5 rounded-full border border-input'
                }
              >
                {selected && (
                  <Check
                    size={13}
                    strokeWidth={2.5}
                    color={colors['primary-foreground']}
                  />
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
      <DarkPalettePicker />
    </View>
  );
}
