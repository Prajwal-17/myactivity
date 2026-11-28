import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { Check, ChevronRight, Palette } from 'lucide-react-native';
import { useReducedMotion } from 'react-native-reanimated';
import {
  darkPaletteOptions,
  darkPalettes,
  type DarkPalette,
} from '@myactivity/shared/design-tokens';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/providers/ThemeProvider';

export function DarkPalettePicker() {
  const { colors, palette, setPalette, setPreview } = useTheme();
  const [draft, setDraft] = useState<DarkPalette | null>(null);
  const reducedMotion = useReducedMotion();
  const selected = darkPaletteOptions.find(({ id }) => id === palette);
  const open = draft !== null;

  useEffect(() => {
    if (open) return () => setPreview(null);
  }, [open, setPreview]);

  function preview(next: DarkPalette | null) {
    setDraft(next);
    setPreview(next);
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dark palettes"
        accessibilityHint={selected?.label}
        onPress={() => preview(palette)}
        className="min-h-14 flex-row items-center gap-3 rounded-lg px-3 active:bg-accent"
      >
        <View className="size-9 items-center justify-center rounded-lg bg-secondary">
          <Palette
            size={19}
            strokeWidth={1.7}
            color={colors['muted-foreground']}
          />
        </View>
        <Text className="min-w-0 flex-1 text-sm">Dark palettes</Text>
        <Text className="text-sm text-muted-foreground">{selected?.label}</Text>
        <ChevronRight size={16} color={colors['muted-foreground']} />
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType={reducedMotion ? 'none' : 'fade'}
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => preview(null)}
        supportedOrientations={['portrait', 'landscape']}
      >
        <View
          className="flex-1 items-center justify-center px-4"
          style={{ backgroundColor: colors.overlay }}
        >
          <Pressable
            className="absolute inset-0"
            onPress={() => preview(null)}
            accessible={false}
          />
          <View
            accessibilityViewIsModal
            className="max-h-[82%] w-full max-w-96 rounded-xl border border-border bg-popover"
          >
            <View className="px-4 pt-4 pb-3">
              <Text role="heading" className="text-base font-semibold">
                Dark palettes
              </Text>
            </View>
            <ScrollView
              className="shrink px-2"
              keyboardShouldPersistTaps="handled"
            >
              <View
                accessibilityRole="radiogroup"
                accessibilityLabel="Preview palette"
                className="gap-1 pb-2"
              >
                {darkPaletteOptions.map(({ id, label }) => (
                  <Pressable
                    key={id}
                    accessibilityRole="radio"
                    accessibilityLabel={label}
                    accessibilityState={{ checked: draft === id }}
                    onPress={() => preview(id)}
                    className="min-h-12 flex-row items-center gap-3 rounded-md px-2 py-1.5 active:bg-accent"
                    style={
                      draft === id && {
                        backgroundColor: colors.secondary,
                      }
                    }
                  >
                    <View
                      className="size-3 shrink-0 rounded-full"
                      style={{ backgroundColor: darkPalettes[id].primary }}
                    />
                    <Text className="min-w-0 flex-1 text-sm">{label}</Text>
                    {draft === id && (
                      <Check size={16} color={colors['primary-text']} />
                    )}
                  </Pressable>
                ))}
              </View>
            </ScrollView>
            <View className="flex-row justify-end gap-2 border-t border-border px-3 py-2">
              <Button variant="ghost" onPress={() => preview(null)}>
                <Text>Cancel</Text>
              </Button>
              <Button
                onPress={() => {
                  if (draft === null) return;
                  setPalette(draft);
                  preview(null);
                }}
              >
                <Text>Apply palette</Text>
              </Button>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
