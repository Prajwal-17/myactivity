import { Pressable, View } from 'react-native';
import { Check } from 'lucide-react-native';
import {
  colors as projectColors,
  type Project,
} from '@myactivity/shared/domain';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/providers/ThemeProvider';

export function ProjectColorPicker({
  value,
  onChange,
  disabled,
}: {
  value: Project['color'];
  onChange: (color: Project['color']) => void;
  disabled: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View className="gap-1">
      <View className="flex-row items-center justify-between">
        <Text className="text-sm text-muted-foreground">Project color</Text>
        <Button
          variant="ghost"
          size="sm"
          disabled={disabled}
          onPress={() =>
            onChange(
              projectColors[Math.floor(Math.random() * projectColors.length)],
            )
          }
        >
          <Text className="text-sm text-muted-foreground">Random</Text>
        </Button>
      </View>
      <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
        {projectColors.map((color) => (
          <Pressable
            key={color}
            accessibilityRole="radio"
            accessibilityLabel={
              color === 'orange'
                ? 'Amber'
                : color[0].toUpperCase() + color.slice(1)
            }
            accessibilityState={{ checked: value === color, disabled }}
            disabled={disabled}
            onPress={() => onChange(color)}
            className="size-12 items-center justify-center"
          >
            <View
              className="size-8 items-center justify-center rounded-full"
              style={{
                backgroundColor:
                  colors[('project-' + color) as keyof typeof colors],
              }}
            >
              {value === color && (
                <Check size={19} color={colors.background} strokeWidth={2.2} />
              )}
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
