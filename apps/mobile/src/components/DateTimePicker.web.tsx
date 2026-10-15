import type { DateTimePickerChangeEvent } from '@react-native-community/datetimepicker';
import { useTheme } from '@/providers/ThemeProvider';

type Props = {
  value: Date;
  mode?: 'date' | 'time';
  themeVariant?: 'dark' | 'light';
  accentColor?: string;
  onValueChange?: (event: DateTimePickerChangeEvent, value: Date) => void;
  onDismiss?: () => void;
};
const pad = (value: number) => String(value).padStart(2, '0');

export default function DateTimePicker({
  value,
  mode = 'date',
  onValueChange,
}: Props) {
  const { colors, dark } = useTheme();
  const date = `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
  const time = `${pad(value.getHours())}:${pad(value.getMinutes())}`;
  return (
    <input
      aria-label={mode === 'date' ? 'Task date' : 'Task time'}
      type={mode}
      value={mode === 'date' ? date : time}
      style={{
        colorScheme: dark ? 'dark' : 'light',
        color: colors.foreground,
        background: colors.background,
        border: `1px solid ${colors.border}`,
        borderRadius: 8,
        padding: 12,
        minHeight: 48,
        font: 'inherit',
      }}
      onChange={(event) => {
        if (!event.currentTarget.value) return;
        const next = new Date(value);
        const parts = event.currentTarget.value
          .split(mode === 'date' ? '-' : ':')
          .map(Number);
        if (mode === 'date') next.setFullYear(parts[0], parts[1] - 1, parts[2]);
        else next.setHours(parts[0], parts[1]);
        onValueChange?.(
          {
            nativeEvent: {
              timestamp: next.getTime(),
              utcOffset: -next.getTimezoneOffset(),
            },
          },
          next,
        );
      }}
    />
  );
}
