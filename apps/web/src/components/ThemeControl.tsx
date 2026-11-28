import { Moon, Sun } from './ui/icons';
import { Button } from './ui/button';
import { useTheme } from '@/src/lib/theme';
import { DarkPaletteControl } from './DarkPaletteControl';

export function ThemeControl() {
  const { preference, setPreference } = useTheme();
  const dark = preference === 'dark';
  const Icon = dark ? Sun : Moon;
  const label = dark ? 'Switch to light theme' : 'Switch to dark theme';
  return (
    <div className="flex items-center gap-1">
      <DarkPaletteControl />
      <Button
        variant="ghost"
        size="icon"
        className="theme-control size-9 text-muted-foreground max-[760px]:size-11"
        aria-label={label}
        aria-pressed={dark}
        title={label}
        onClick={() => setPreference(dark ? 'light' : 'dark')}
      >
        <Icon className="size-[18px]" />
      </Button>
    </div>
  );
}
