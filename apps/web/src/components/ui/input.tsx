import { cn } from '@/src/lib/utils';
import * as React from 'react';
import { fieldSurface } from './styles';

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'h-10 w-full min-w-0 py-1 text-sm caret-(--ui-selected-ink) transition-[background-color,border-color,color,box-shadow] duration-feedback selection:bg-(--ui-selected) selection:text-(--ui-selected-ink) file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-current placeholder:opacity-100 disabled:cursor-not-allowed disabled:opacity-50 max-[760px]:text-base',
        fieldSurface,
        className,
      )}
      {...props}
    />
  );
}

export { Input };
