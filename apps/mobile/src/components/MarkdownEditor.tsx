import { Linking, View, Text as NativeText } from 'react-native';
import Markdown, { type RenderFunction } from 'react-native-markdown-display';
import { Eye, Pencil } from 'lucide-react-native';
import { toggleMarkdownTask } from '@myactivity/shared/domain/markdown';
import { markdownSegments } from '@/lib/markdown';
import { Text } from './ui/text';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
import { useTheme } from '@/providers/ThemeProvider';
import { SearchHighlight } from './SearchHighlight';

export function MarkdownEditor({
  value,
  onChange,
  preview,
  setPreview,
  label,
  disabled = false,
  showHeader = true,
  fill = false,
  compact = false,
  placeholder = 'Add a description…',
  highlightWords,
}: {
  value: string;
  onChange: (value: string) => void;
  preview: boolean;
  setPreview: (value: boolean) => void;
  label: string;
  disabled?: boolean;
  showHeader?: boolean;
  fill?: boolean;
  compact?: boolean;
  placeholder?: string;
  highlightWords?: readonly string[];
}) {
  const { colors } = useTheme();
  const highlighted: RenderFunction = (
    node,
    _children,
    _parents,
    styles,
    inheritedStyles = {},
  ) => (
    <NativeText key={node.key} style={[inheritedStyles, styles[node.type]]}>
      <SearchHighlight
        text={
          node.type === 'fence' || node.type === 'code_block'
            ? node.content.replace(/\n$/, '')
            : node.content
        }
        words={highlightWords ?? []}
      />
    </NativeText>
  );
  const style = {
    body: {
      color: colors.foreground,
      fontFamily: 'Geist_400Regular',
      fontSize: 15,
      lineHeight: 22,
    },
    link: { color: colors['primary-text'] },
    heading1: { fontSize: 20, fontFamily: 'Geist_600SemiBold' },
    heading2: { fontSize: 18, fontFamily: 'Geist_600SemiBold' },
    code_inline: {
      backgroundColor: colors.secondary,
      color: colors.foreground,
    },
    fence: {
      backgroundColor: colors.secondary,
      color: colors.foreground,
      borderColor: colors.border,
    },
    blockquote: {
      backgroundColor: colors.secondary,
      borderColor: colors.border,
    },
    hr: { backgroundColor: colors.border },
  };
  const render = (text: string) => (
    <Markdown
      style={style}
      rules={
        highlightWords?.length
          ? {
              text: highlighted,
              code_inline: highlighted,
              code_block: highlighted,
              fence: highlighted,
            }
          : undefined
      }
      onLinkPress={(url) => {
        if (/^(https?:|mailto:)/i.test(url)) void Linking.openURL(url);
        return false;
      }}
    >
      {text}
    </Markdown>
  );
  return (
    <View className={fill ? 'min-h-0 flex-1 gap-2' : 'gap-2'}>
      {showHeader && (
        <View className="flex-row items-center justify-between">
          <Text className="font-medium text-sm text-muted-foreground">
            {label}
          </Text>
          {!!value.trim() && (
            <Button
              variant="ghost"
              size="sm"
              disabled={disabled}
              accessibilityLabel={
                preview ? `Edit ${label}` : `Preview ${label}`
              }
              onPress={() => setPreview(!preview)}
            >
              {preview ? (
                <Pencil size={15} color={colors['muted-foreground']} />
              ) : (
                <Eye size={15} color={colors['muted-foreground']} />
              )}
              <Text className="text-xs text-muted-foreground">
                {preview ? 'Edit' : 'Preview'}
              </Text>
            </Button>
          )}
        </View>
      )}
      {preview ? (
        <View>
          {value ? (
            markdownSegments(value).map((segment, index) =>
              segment.kind === 'markdown' ? (
                <View key={index}>{render(segment.text)}</View>
              ) : (
                <View key={index} className="flex-row items-start">
                  <Checkbox
                    checked={segment.checked}
                    disabled={disabled}
                    accessibilityLabel={segment.text}
                    onCheckedChange={() =>
                      onChange(toggleMarkdownTask(value, segment.line))
                    }
                  />
                  <View className="min-w-0 flex-1">{render(segment.text)}</View>
                </View>
              ),
            )
          ) : (
            <Text className="py-4 text-muted-foreground">No notes yet.</Text>
          )}
        </View>
      ) : (
        <Input
          multiline
          textAlignVertical="top"
          className={
            fill
              ? 'min-h-64 flex-1 border-0 bg-transparent px-0 py-2 text-base leading-6'
              : compact
                ? 'min-h-24 border-border bg-secondary/40 px-3 py-3 text-base leading-6'
                : 'min-h-24 border-0 bg-transparent px-0 py-2 text-base leading-6'
          }
          value={value}
          onChangeText={onChange}
          editable={!disabled}
          accessibilityLabel={label}
          placeholder={placeholder}
          maxLength={10000}
          scrollEnabled={false}
        />
      )}
    </View>
  );
}
