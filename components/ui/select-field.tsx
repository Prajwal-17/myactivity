'use client';
import { Children, cloneElement, isValidElement, type ReactNode } from 'react';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectGroup,
} from './select';

// A compact composition of shadcn Select for the app's single-value fields.
export function SelectField({
  value,
  onValueChange,
  children,
  id,
  ...props
}: {
  value: string | number | null;
  onValueChange: (value: string) => void;
  children: ReactNode;
  id?: string;
  'aria-label'?: string;
  disabled?: boolean;
}) {
  const options = Children.toArray(children)
    .filter(isValidElement<{ value: string | number; children: ReactNode }>)
    .map((child) => cloneElement(child, { value: String(child.props.value) }));
  const items = options.map((child) => ({
    value: String(child.props.value),
    label: child.props.children,
  }));
  return (
    <Select
      value={String(value ?? '')}
      onValueChange={(next) => onValueChange(String(next ?? ''))}
      items={items}
      disabled={props.disabled}
    >
      <SelectTrigger
        id={id}
        aria-label={props['aria-label']}
        className="w-full"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        <SelectGroup>{options}</SelectGroup>
      </SelectContent>
    </Select>
  );
}
