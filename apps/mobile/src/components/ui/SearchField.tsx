import { useRef, useState, type ComponentRef, type RefObject } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { useTheme } from '@/providers/ThemeProvider';
import { Button } from './button';
import { Input } from './input';

type Props = Pick<TextInputProps, 'autoFocus' | 'onSubmitEditing'> & {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  clearLabel?: string;
  placeholder?: string;
  inputRef?: RefObject<ComponentRef<typeof TextInput> | null>;
  inset?: boolean;
};

export function SearchField({
  label,
  value,
  onChangeText,
  clearLabel = 'Clear search',
  placeholder = label,
  inputRef,
  inset = false,
  ...props
}: Props) {
  const localInput = useRef<ComponentRef<typeof TextInput>>(null);
  const input = inputRef ?? localInput;
  const [focused, setFocused] = useState(false);
  const { colors, dark } = useTheme();
  return (
    <View
      className="min-h-12 flex-row items-center gap-2 pl-3"
      style={{ zIndex: 0 }}
    >
      <View
        pointerEvents="none"
        className="absolute inset-x-0 inset-y-1.5 rounded-xl border"
        style={{
          zIndex: -1,
          backgroundColor: inset ? colors.secondary : colors.card,
          borderColor: focused ? colors['muted-foreground'] : 'transparent',
        }}
      />
      <Search size={16} strokeWidth={1.8} color={colors['muted-foreground']} />
      <Input
        {...props}
        ref={input}
        accessibilityLabel={label}
        placeholder={placeholder}
        value={value}
        onChangeText={onChangeText}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        keyboardAppearance={dark ? 'dark' : 'light'}
        underlineColorAndroid="transparent"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="w-auto flex-1 border-0 bg-transparent px-0 pr-2 text-sm focus-visible:ring-0"
      />
      {value.length > 0 && (
        <Button
          variant="ghost"
          size="icon"
          accessibilityLabel={clearLabel}
          onPress={() => {
            onChangeText('');
            input.current?.focus();
          }}
        >
          <X size={16} strokeWidth={2} color={colors['muted-foreground']} />
        </Button>
      )}
    </View>
  );
}
