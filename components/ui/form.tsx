'use client';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

// Form is the semantic boundary; fields and validation UI use shadcn Field.
export function Form({ className, ...props }: ComponentProps<'form'>) {
  return (
    <form data-slot="form" className={cn('space-y-4', className)} {...props} />
  );
}
