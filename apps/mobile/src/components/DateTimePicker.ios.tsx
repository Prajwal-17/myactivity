import { useState } from 'react';
import { Host, BottomSheet, Column, Row, Spacer, Button, Text } from '@expo/ui';
import { DatePicker } from '@expo/ui/swift-ui';
import { datePickerStyle } from '@expo/ui/swift-ui/modifiers';
import type { DateTimePickerProps } from '@expo/ui/community/datetime-picker';
import { useTheme } from '@/providers/ThemeProvider';

/** Wheels emit on every tick. Keep the choice local until Done so choosing an
 * hour never dismisses the picker before the user can choose the minutes. */
export default function DateTimePicker({
  value,
  mode = 'date',
  onValueChange,
  onDismiss,
}: DateTimePickerProps) {
  const [draft, setDraft] = useState(value);
  const { colors, dark } = useTheme();
  return (
    <Host
      colorScheme={dark ? 'dark' : 'light'}
      seedColor={colors['primary-text']}
    >
      <BottomSheet
        isPresented
        onDismiss={() => onDismiss?.()}
        containerColor={colors.popover}
      >
        <Column spacing={12}>
          <Row alignment="center">
            <Button
              variant="text"
              onPress={() => onDismiss?.()}
              label="Cancel"
            />
            <Spacer />
            <Text
              textStyle={{
                fontSize: 16,
                fontWeight: '600',
                color: colors.foreground,
              }}
            >
              {mode === 'time' ? 'Time' : 'Schedule'}
            </Text>
            <Spacer />
            <Button
              variant="text"
              label="Done"
              onPress={() =>
                onValueChange?.(
                  {
                    nativeEvent: {
                      timestamp: draft.getTime(),
                      utcOffset: -draft.getTimezoneOffset(),
                    },
                  },
                  draft,
                )
              }
            />
          </Row>
          <DatePicker
            selection={draft}
            onDateChange={setDraft}
            displayedComponents={[mode === 'time' ? 'hourAndMinute' : 'date']}
            modifiers={[
              datePickerStyle(mode === 'time' ? 'wheel' : 'graphical'),
            ]}
          />
        </Column>
      </BottomSheet>
    </Host>
  );
}
