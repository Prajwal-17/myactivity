import type { ReactNode } from 'react';
import { useTheme } from '@/providers/ThemeProvider';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';

export function EditorContainer({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior="height"
      automaticOffset
    >
      {children}
    </KeyboardAvoidingView>
  );
}
