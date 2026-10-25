import { Text as NativeText } from 'react-native';
import { highlightWritingText } from '@myactivity/shared/domain/writing-search';
import { useTheme } from '@/providers/ThemeProvider';

export function SearchHighlight({
  text,
  words,
}: {
  text: string;
  words: readonly string[];
}) {
  const { colors } = useTheme();
  return (
    <NativeText>
      {highlightWritingText(text, words).map((part, index) => (
        <NativeText
          key={index}
          style={
            part.match
              ? {
                  backgroundColor: colors['primary-soft'],
                  color: colors['primary-text'],
                }
              : undefined
          }
        >
          {part.text}
        </NativeText>
      ))}
    </NativeText>
  );
}
