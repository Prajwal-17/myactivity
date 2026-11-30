import { MoonStar, SunMedium } from './ui/icons';
import { Button } from './ui/button';
import { useTheme } from '@/src/lib/theme';

export function ThemeControl() {
  const { preference, setPreference } = useTheme();
  const dark = preference === 'dark';
  const Icon = dark ? SunMedium : MoonStar;
  const label = dark ? 'Switch to light theme' : 'Switch to dark theme';
  return (
    <Button
      variant="ghost"
      size="icon"
      className="theme-control size-9 text-muted-foreground max-[350px]:size-8"
      aria-label={label}
      aria-pressed={dark}
      title={label}
      onClick={() => setPreference(dark ? 'light' : 'dark')}
    >
      <Icon
        aria-hidden="true"
        className={
          dark
            ? 'size-4 text-(--ui-today-icon) [&_circle]:fill-current'
            : 'size-4 text-project-violet [&_path:last-child]:fill-current'
        }
      />
    </Button>
  );
}
