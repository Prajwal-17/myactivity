import { ActivityIndicator, View } from 'react-native';
import { Text } from './text';
import { Button } from './button';
import { useTheme } from '@/providers/ThemeProvider';

export function Status({
  title,
  message,
  retry,
  busy = false,
}: {
  title: string;
  message?: string;
  retry?: () => void;
  busy?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      className="flex-1 justify-center gap-4 px-6 py-10"
      accessibilityLiveRegion="polite"
    >
      {busy && (
        <ActivityIndicator
          color={colors['primary-text']}
          accessibilityLabel="Loading"
        />
      )}
      <Text className="text-center font-semibold text-xl" role="heading">
        {title}
      </Text>
      {message && (
        <Text className="text-center text-muted-foreground">{message}</Text>
      )}
      {retry && (
        <Button variant="secondary" onPress={retry}>
          <Text>Retry</Text>
        </Button>
      )}
    </View>
  );
}
export function InlineError({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  return (
    <View className="gap-2 py-3" accessibilityLiveRegion="assertive">
      <Text className="text-destructive-foreground">{message}</Text>
      {retry && (
        <Button variant="secondary" onPress={retry}>
          <Text>Retry</Text>
        </Button>
      )}
    </View>
  );
}
