import { useRef, type ComponentRef, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Check, ChevronDown } from 'lucide-react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useTheme } from '@/providers/ThemeProvider';
import { cn } from '@/lib/utils';
import { Button } from './button';
import { SafeAreaView } from './safe-area';
import { Text } from './text';

export function PickerDialog({
  label,
  onClose,
  onShow,
  header,
  children,
}: {
  label: string;
  onClose: () => void;
  onShow?: () => void;
  header?: ReactNode;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const cancel = useRef<ComponentRef<typeof Pressable>>(null);
  return (
    <Modal
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType={reduced || Platform.OS === 'web' ? 'none' : 'fade'}
      onShow={() => {
        if (onShow) onShow();
        else if (Platform.OS === 'web') cancel.current?.focus();
      }}
      onRequestClose={() => {
        if (header && Platform.OS === 'android' && Keyboard.isVisible()) {
          Keyboard.dismiss();
          return;
        }
        onClose();
      }}
    >
      <Pressable
        style={styles.backdrop}
        accessible={false}
        importantForAccessibility="no"
        tabIndex={-1}
        onPress={onClose}
      />
      <SafeAreaView pointerEvents="box-none" style={styles.safeArea}>
        <KeyboardAvoidingView
          pointerEvents="box-none"
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.layout, header ? styles.top : styles.center]}
        >
          <View
            accessibilityViewIsModal
            accessibilityLabel={label}
            role="dialog"
            className="w-full overflow-hidden rounded-2xl bg-popover"
            style={styles.panel}
          >
            <View className="min-h-12 flex-row items-center px-2 pt-1">
              {header ?? (
                <>
                  <View className="w-[68px]" />
                  <Text
                    role="heading"
                    className="flex-1 text-center font-semibold"
                  >
                    {label}
                  </Text>
                </>
              )}
              <Button
                ref={cancel}
                variant="ghost"
                accessibilityLabel={`Cancel ${label.toLowerCase()}`}
                className="min-w-[68px] rounded-xl px-2"
                onPress={onClose}
              >
                <Text className="text-muted-foreground">Cancel</Text>
              </Button>
            </View>
            {children}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

export function PickerTrigger({
  label,
  value,
  color,
  disabled,
  expanded,
  onPress,
}: {
  label: string;
  value: string;
  color?: string;
  disabled?: boolean;
  expanded?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Button
      variant="secondary"
      size="sm"
      disabled={disabled}
      accessibilityLabel={`${label}: ${value}`}
      aria-expanded={expanded}
      onPress={onPress}
      className="max-w-full justify-start border border-border px-3"
    >
      <Text
        className="shrink text-sm"
        numberOfLines={1}
        style={{ color: color ?? colors.foreground }}
      >
        {value}
      </Text>
      <ChevronDown size={14} color={colors['muted-foreground']} />
    </Button>
  );
}

export function PickerRow({
  label,
  detail,
  icon,
  selected,
  onPress,
}: {
  label: string;
  detail?: string;
  icon: ReactNode;
  selected?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const webSelection =
    Platform.OS === 'web' ? { 'aria-pressed': selected } : {};
  return (
    <Button
      {...webSelection}
      variant="ghost"
      onPress={onPress}
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      accessibilityState={{ selected }}
      className={cn(
        'min-h-12 justify-start gap-3 rounded-xl px-2.5 py-2',
        selected && 'bg-secondary',
      )}
    >
      {icon}
      <View className="min-w-0 flex-1">
        <Text className="text-left text-base" numberOfLines={detail ? 1 : 2}>
          {label}
        </Text>
        {detail && (
          <Text
            className="text-left text-xs text-muted-foreground"
            numberOfLines={1}
          >
            {detail}
          </Text>
        )}
      </View>
      {selected && (
        <Check size={17} strokeWidth={2.5} color={colors.foreground} />
      )}
    </Button>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: '#00000066' },
  safeArea: { flex: 1 },
  layout: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  top: { paddingTop: 32 },
  center: { justifyContent: 'center', paddingTop: 12 },
  panel: {
    maxWidth: 380,
    maxHeight: '100%',
    flexShrink: 1,
    boxShadow: '0 8px 28px #00000040',
  },
});
