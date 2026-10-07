import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from '@/src/components/ui/icons';
import { Toaster as Sonner, type ToasterProps } from 'sonner';
import { useTheme } from '@/src/lib/theme';

const Toaster = ({ ...props }: ToasterProps) => {
  const { preference } = useTheme();
  return (
    <Sonner
      theme={preference}
      className="toaster group font-sans max-[760px]:!left-auto max-[760px]:!right-3 max-[760px]:!w-[min(360px,calc(100vw-24px))] max-[760px]:!max-w-[calc(100vw-24px)] max-[760px]:[&_[data-sonner-toast]]:!w-full max-[760px]:[&_[data-sonner-toast]]:!min-h-12"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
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
