import { Linking, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Copy } from 'lucide-react-native';
import { taskTitleParts } from '@myactivity/shared/domain/task-links';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/providers/ThemeProvider';

export function TaskTitle({
  title,
  done = false,
  linksEnabled = true,
  compact = false,
}: {
  title: string;
  done?: boolean;
  linksEnabled?: boolean;
  compact?: boolean;
}) {
  return (
    <Text
      className={`${compact ? 'text-sm leading-5' : 'text-base leading-[21px]'} ${done ? 'text-muted-foreground line-through' : ''}`}
    >
      {taskTitleParts(title).map((part, index) =>
        part.url ? (
          <Text
            key={index}
            className="text-primary-text underline"
            accessibilityRole={linksEnabled ? 'link' : undefined}
            onPress={
              linksEnabled ? () => void Linking.openURL(part.url!) : undefined
            }
          >
            {part.label}
          </Text>
        ) : (
          part.text
        ),
      )}
    </Text>
  );
}
export function TaskLinks({
  title,
  notify,
}: {
  title: string;
  notify: (message: string) => void;
}) {
  const { colors } = useTheme();
  return (
    <View>
      {taskTitleParts(title)
        .filter((part) => part.url)
        .map((part, index) => (
          <View key={index} className="flex-row items-center gap-2">
            <Button
              variant="link"
              className="min-w-0 flex-1 items-start"
              onPress={() => void Linking.openURL(part.url!)}
            >
              <Text className="text-primary-text">{part.label}</Text>
            </Button>
            <Button
              size="icon"
              variant="ghost"
              accessibilityLabel={`Copy ${part.url}`}
              onPress={() => {
                void Clipboard.setStringAsync(part.url!)
                  .then(() => notify('Link copied.'))
                  .catch(() => notify('Could not copy the link.'));
              }}
            >
              <Copy size={18} color={colors.foreground} />
            </Button>
          </View>
        ))}
    </View>
  );
}
