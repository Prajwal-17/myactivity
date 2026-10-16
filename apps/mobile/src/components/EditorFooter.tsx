import { View } from 'react-native';
import { Text } from './ui/text';
import { Button } from './ui/button';

export function EditorFooter({
  onCancel,
  onSave,
  busy,
  disabled,
  label = 'Save',
  status,
}: {
  onCancel: () => void;
  onSave: () => void;
  busy: boolean;
  disabled: boolean;
  label?: string;
  status?: string;
}) {
  return (
    <View className="flex-row items-center justify-between gap-3 border-t border-border bg-background px-5 py-3">
      <Button variant="ghost" disabled={busy} onPress={onCancel}>
        <Text>Cancel</Text>
      </Button>
      <View className="min-w-0 flex-1 items-end">
        {status && (
          <Text
            className="text-xs text-muted-foreground"
            accessibilityLiveRegion="polite"
          >
            {status}
          </Text>
        )}
      </View>
      <Button
        variant={disabled ? 'secondary' : 'default'}
        disabled={disabled}
        accessibilityState={{ busy }}
        onPress={onSave}
        className={'min-w-24' + (disabled ? ' opacity-100' : '')}
      >
        <Text className={disabled ? 'text-muted-foreground' : undefined}>
          {busy ? 'Saving…' : label}
        </Text>
      </Button>
    </View>
  );
}
