// Adapted from React Native Reusables (MIT); see NOTICE.md.
import { cn } from '@/lib/utils';
import { Platform, TextInput } from 'react-native';
import { useTheme } from '@/providers/ThemeProvider';

function Input({
  className,
  style,
  placeholderTextColor,
  ...props
}: React.ComponentProps<typeof TextInput> & React.RefAttributes<TextInput>) {
  const { colors } = useTheme();
  return (
    <TextInput
      className={cn(
        'border-input bg-background text-foreground min-h-12 w-full min-w-0 rounded-lg border px-3 py-2 text-base leading-6',
        props.editable === false &&
          cn(
            'opacity-50',
            Platform.select({
              web: 'disabled:pointer-events-none disabled:cursor-not-allowed',
            }),
          ),
        Platform.select({
          web: cn(
            'placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground outline-none transition-[color,box-shadow] md:text-sm',
            'focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]',
            'aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive',
          ),
        }),
        className,
      )}
      placeholderTextColor={placeholderTextColor ?? colors['muted-foreground']}
      selectionColor={colors['primary-text']}
      style={[
        {
          fontFamily: className?.includes('font-semibold')
            ? 'Geist_600SemiBold'
            : 'Geist_400Regular',
        },
        style,
      ]}
      {...props}
    />
  );
}

export { Input };
