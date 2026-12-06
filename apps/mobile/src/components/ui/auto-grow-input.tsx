import { useLayoutEffect, useRef, useState } from 'react';
import { Platform, type TextInputInstance, type TextStyle } from 'react-native';
import { Input } from './input';

/** Grow with multiline content, but keep very long text scrollable. */
export function AutoGrowInput({
  maxHeight = 240,
  style,
  value,
  ...props
}: React.ComponentProps<typeof Input> & { maxHeight?: number }) {
  const ref = useRef<TextInputInstance>(null);
  const [height, setHeight] = useState(48);
  useLayoutEffect(() => {
    if (Platform.OS !== 'web' || !ref.current) return;
    const element = ref.current as unknown as HTMLTextAreaElement;
    // Reset first so the measurement can shrink when text is removed, too.
    element.style.height = '0px';
    setHeight(Math.max(48, Math.min(maxHeight, element.scrollHeight)));
  }, [value, maxHeight]);
  return (
    <Input
      {...props}
      ref={ref}
      multiline
      value={value}
      scrollEnabled={height >= maxHeight}
      onContentSizeChange={(event) => {
        if (Platform.OS !== 'web')
          setHeight(
            Math.max(
              48,
              Math.min(maxHeight, event.nativeEvent.contentSize.height),
            ),
          );
      }}
      style={[
        style,
        { height },
        Platform.OS === 'web'
          ? ({ resize: 'none' } as unknown as TextStyle)
          : undefined,
      ]}
    />
  );
}
