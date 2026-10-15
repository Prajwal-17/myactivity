import type { ReactNode } from 'react';
import { useTheme } from '@/providers/ThemeProvider';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useHeaderHeight } from 'expo-router/react-navigation';

export function EditorContainer({ children }: { children: ReactNode }) {
  const headerHeight = useHeaderHeight();
  const { colors } = useTheme();
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
    >
      {children}
    </KeyboardAvoidingView>
  );
}
