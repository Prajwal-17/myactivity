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
    <View className="gap-2 border-t border-border bg-background px-5 py-3">
      {status && (
        <Text
          className="text-center text-xs text-muted-foreground"
          accessibilityLiveRegion="polite"
        >
          {status}
        </Text>
      )}
      <View className="flex-row items-center gap-3">
        <Button
          size="sm"
          className="flex-1"
          variant="secondary"
          disabled={busy}
          onPress={onCancel}
        >
          <Text>Cancel</Text>
        </Button>
        <Button
          size="sm"
          variant={disabled ? 'secondary' : 'default'}
          disabled={disabled}
          accessibilityState={{ busy }}
          onPress={onSave}
          className={'flex-1' + (disabled ? ' opacity-100' : '')}
        >
          <Text className={disabled ? 'text-muted-foreground' : undefined}>
            {busy ? 'Saving…' : label}
          </Text>
        </Button>
      </View>
    </View>
  );
}
