import { useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  View,
  KeyboardAvoidingView,
} from 'react-native';
import { Check, X } from 'lucide-react-native';
import { SafeAreaView } from './safe-area';
import { SearchField } from './SearchField';
import { Text } from './text';
import { Button } from './button';
import { PickerTrigger } from './PickerDialog';
import { useTheme } from '@/providers/ThemeProvider';
import { useReducedMotion } from 'react-native-reanimated';

export type SelectOption = { value: string; label: string; color?: string };
export function SelectField({
  label,
  value,
  options,
  onChange,
  disabled = false,
}: {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const selected = options.find((option) => option.value === value);
  const close = () => {
    setOpen(false);
    setSearch('');
  };
  return (
    <>
      <PickerTrigger
        label={label}
        value={selected?.label ?? 'Choose'}
        color={selected?.color}
        disabled={disabled}
        expanded={open}
        onPress={() => setOpen(true)}
      />
      <Modal
        statusBarTranslucent
        navigationBarTranslucent
        visible={open}
        animationType={reduced ? 'fade' : 'slide'}
        presentationStyle="pageSheet"
        onRequestClose={close}
        supportedOrientations={['portrait']}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
          <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
            <View className="flex-row items-center justify-between border-b border-border px-5 py-2">
              <Text className="font-semibold text-lg" role="heading">
                {label}
              </Text>
              <Button
                variant="ghost"
                size="icon"
                accessibilityLabel={`Close ${label}`}
                onPress={close}
              >
                <X size={20} color={colors.foreground} />
              </Button>
            </View>
            <View className="mx-5 my-3">
              <SearchField
                value={search}
                onChangeText={setSearch}
                label={`Search ${label.toLowerCase()}`}
                placeholder={`Search ${label.toLowerCase()}…`}
              />
            </View>
            <FlatList
              showsVerticalScrollIndicator={false}
              showsHorizontalScrollIndicator={false}
              style={{ flex: 1 }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              data={options.filter((option) =>
                option.label
                  .toLocaleLowerCase()
                  .includes(search.trim().toLocaleLowerCase()),
              )}
              keyExtractor={(option) => option.value}
              contentContainerStyle={{
                paddingHorizontal: 12,
                paddingBottom: 24,
              }}
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: value === item.value }}
                  accessibilityLabel={item.label}
                  className="min-h-14 flex-row items-center gap-3 rounded-lg px-3 py-3"
                  style={({ pressed }) => ({
                    backgroundColor: pressed ? colors.accent : 'transparent',
                  })}
                  onPress={() => {
                    onChange(item.value);
                    close();
                  }}
                >
                  <Text
                    className="min-w-0 flex-1"
                    style={{ color: item.color ?? colors.foreground }}
                  >
                    {item.label}
                  </Text>
                  {value === item.value && (
                    <Check size={19} color={colors['primary-text']} />
                  )}
                </Pressable>
              )}
              ListEmptyComponent={
                <Text className="px-3 py-8 text-muted-foreground">
                  No matches. Try another name.
                </Text>
              }
            />
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
