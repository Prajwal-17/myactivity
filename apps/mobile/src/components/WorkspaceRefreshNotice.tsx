import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { WarningCircle } from '@/components/ui/filled-icons';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { workspaceColumnWidth } from '@/navigation/use-workspace-insets';
import { useTheme } from '@/providers/ThemeProvider';

/** Keep the recovery action in place while a manual refresh is running. */
export function WorkspaceRefreshNotice({
  resourceName,
}: {
  resourceName: string;
}) {
  const { error, online, loading, refresh } = useWorkspace();
  const { colors } = useTheme();
  const [retrying, setRetrying] = useState(false);
  const [retryFailed, setRetryFailed] = useState(false);
  const inFlight = useRef(false);
  useEffect(() => {
    if (loading && !retrying) setRetryFailed(false);
  }, [loading, retrying]);

  async function retry() {
    if (inFlight.current || !online) return;
    inFlight.current = true;
    setRetrying(true);
    setRetryFailed(false);
    try {
      await refresh();
    } catch {
      setRetryFailed(true);
    } finally {
      inFlight.current = false;
      setRetrying(false);
    }
  }

  // The offline notice already explains that local changes are safe.
  if (!online || (!error && !retrying && !retryFailed)) return null;
  return (
    <View
      style={{
        width: '100%',
        maxWidth: workspaceColumnWidth,
        alignSelf: 'center',
        paddingHorizontal: 16,
        paddingTop: 4,
        paddingBottom: 4,
      }}
    >
      <View
        testID="workspace-refresh-notice"
        className="min-h-14 flex-row items-center gap-3 rounded-xl bg-secondary pl-3 pr-1"
      >
        <WarningCircle size={19} color={colors['destructive-foreground']} />
        <View className="min-w-0 flex-1 py-2" accessibilityLiveRegion="polite">
          <Text className="text-sm font-semibold">
            {retrying ? 'Refreshing…' : 'Could not refresh'}
          </Text>
          <Text className="text-xs text-muted-foreground">
            Your {resourceName} are still available.
          </Text>
        </View>
        <Button
          variant="ghost"
          disabled={retrying}
          accessibilityLabel="Retry refreshing workspace"
          accessibilityState={{ busy: retrying, disabled: retrying }}
          onPress={() => void retry()}
          className="min-w-16 px-3"
        >
          {retrying ? (
            <ActivityIndicator
              size="small"
              color={colors['muted-foreground']}
            />
          ) : (
            <Text className="text-sm font-semibold">Retry</Text>
          )}
        </Button>
      </View>
    </View>
  );
}
