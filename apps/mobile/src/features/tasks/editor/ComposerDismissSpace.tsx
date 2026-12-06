import { Pressable } from 'react-native';
import { useTaskComposer } from './task-composer-context';

/** Tapping the space below the list closes the inline editor after saving. */
export function ComposerDismissSpace() {
  const composer = useTaskComposer();
  if (!composer?.activeId) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Close task editor"
      onPress={composer.close}
      style={{ flexGrow: 1, minHeight: 72 }}
    />
  );
}
