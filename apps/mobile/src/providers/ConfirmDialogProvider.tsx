import { createContext, useContext, useState, type ReactNode } from 'react';
import { Keyboard, Modal, Pressable, View } from 'react-native';
import { LogOut, Trash2, Undo2 } from 'lucide-react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useTheme } from './ThemeProvider';

type Confirmation = {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  icon: 'discard' | 'delete' | 'sign-out';
  onConfirm: () => void;
};
const icons = { discard: Undo2, delete: Trash2, 'sign-out': LogOut };
const ConfirmContext = createContext<((dialog: Confirmation) => void) | null>(
  null,
);

export function useConfirm() {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error('ConfirmDialogProvider is missing');
  return confirm;
}

export function ConfirmDialogProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<Confirmation | null>(null);
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const close = () => setDialog(null);
  const Icon = dialog ? icons[dialog.icon] : Undo2;
  return (
    <ConfirmContext.Provider
      value={(value) => {
        Keyboard.dismiss();
        setDialog(value);
      }}
    >
      {children}
      <Modal
        visible={!!dialog}
        transparent
        animationType={reduced ? 'none' : 'fade'}
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={close}
        supportedOrientations={['portrait', 'landscape']}
      >
        <View
          className="flex-1 items-center justify-center px-6"
          style={{ backgroundColor: colors.overlay }}
        >
          <Pressable
            className="absolute inset-0"
            onPress={close}
            accessible={false}
          />
          {dialog && (
            <View
              accessibilityViewIsModal
              accessibilityRole="alert"
              className="w-full max-w-96 gap-5 rounded-2xl bg-popover p-6"
            >
              <View className="size-11 items-center justify-center rounded-full bg-secondary">
                <Icon
                  size={22}
                  strokeWidth={1.7}
                  color={
                    dialog.icon === 'discard'
                      ? colors['primary-text']
                      : colors['destructive-foreground']
                  }
                />
              </View>
              <View className="gap-2">
                <Text role="heading" className="font-semibold text-lg">
                  {dialog.title}
                </Text>
                <Text className="text-sm leading-6 text-muted-foreground">
                  {dialog.message}
                </Text>
              </View>
              <View className="flex-row gap-3">
                <Button variant="secondary" className="flex-1" onPress={close}>
                  <Text>{dialog.cancelLabel ?? 'Cancel'}</Text>
                </Button>
                <Button
                  variant={
                    dialog.icon === 'discard' ? 'default' : 'destructive'
                  }
                  className="flex-1"
                  onPress={() => {
                    close();
                    dialog.onConfirm();
                  }}
                >
                  <Text>{dialog.confirmLabel}</Text>
                </Button>
              </View>
            </View>
          )}
        </View>
      </Modal>
    </ConfirmContext.Provider>
  );
}
