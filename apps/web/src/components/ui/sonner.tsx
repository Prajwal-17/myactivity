import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from '@/src/components/ui/icons';
import { Toaster as Sonner, type ToasterProps } from 'sonner';
import { useTheme } from '@/src/lib/theme';
import { cn } from '@/src/lib/utils';
import { iconTone } from './styles';

const Toaster = ({ ...props }: ToasterProps) => {
  const { preference } = useTheme();
  return (
    <Sonner
      theme={preference}
      className="toaster group font-sans max-[760px]:hidden"
      icons={{
        success: <CircleCheckIcon className={cn('size-4', iconTone.success)} />,
        info: <InfoIcon className={cn('size-4', iconTone.info)} />,
        warning: (
          <TriangleAlertIcon className={cn('size-4', iconTone.warning)} />
        ),
        error: <OctagonXIcon className={cn('size-4', iconTone.danger)} />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          '--normal-bg': 'var(--ui-surface)',
          '--normal-text': 'var(--ui-ink)',
          '--normal-border': 'var(--ui-edge)',
          '--border-radius': 'var(--radius)',
          '--toast-close-button-start': 'unset',
          '--toast-close-button-end': '0',
          '--toast-close-button-transform': 'translate(35%, -35%)',
        } as React.CSSProperties
      }
      {...props}
    />
  );
};

export { Toaster };
