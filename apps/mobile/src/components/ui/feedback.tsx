import { ActivityIndicator, View } from 'react-native';
import { Text } from './text';
import { Button } from './button';
import { SafeAreaView } from './safe-area';
import { Logo } from '../Logo';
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
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View className="flex-1 items-center justify-center px-7">
        <Logo small />
        <View
          className="mt-8 flex-row items-center gap-3"
          accessibilityLiveRegion="polite"
        >
          {busy && (
            <ActivityIndicator
              color={colors['muted-foreground']}
              accessibilityLabel="Loading"
            />
          )}
          <Text className="text-center text-base text-muted-foreground">
            {title}
          </Text>
        </View>
        {message && (
          <Text className="mt-3 max-w-sm text-center text-sm text-muted-foreground">
            {message}
          </Text>
        )}
        {retry && (
          <Button variant="secondary" className="mt-6 px-6" onPress={retry}>
            <Text>Try again</Text>
          </Button>
        )}
      </View>
    </SafeAreaView>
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
      <Text className="text-sm text-destructive-foreground">{message}</Text>
      {retry && (
        <Button
          className="self-start"
          variant="secondary"
          size="sm"
          onPress={retry}
        >
          <Text>Retry</Text>
        </Button>
      )}
    </View>
  );
}
