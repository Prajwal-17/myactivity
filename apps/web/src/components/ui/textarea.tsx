import { cn } from '@/src/lib/utils';
import * as React from 'react';
import { fieldSurface } from './styles';

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'flex field-sizing-content min-h-16 w-full py-2 text-sm caret-(--ui-selected-ink) transition-[background-color,border-color,color,box-shadow] duration-feedback selection:bg-(--ui-selected) selection:text-(--ui-selected-ink) placeholder:opacity-100 disabled:cursor-not-allowed disabled:opacity-50 max-[760px]:text-base',
        fieldSurface,
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
