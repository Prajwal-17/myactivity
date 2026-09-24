import { X } from 'lucide-react';
import { Button } from './ui/button';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from './ui/select';
export function TimePicker({
  value,
  onChange,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const [hour, minute] = value ? value.split(':') : [];
  return (
    <fieldset className="flex items-center gap-1">
      <legend className="sr-only">Task time</legend>
      <Select
        disabled={disabled}
        value={hour || ''}
        onValueChange={(v) => onChange(`${v}:${minute || '00'}`)}
      >
        <SelectTrigger aria-label="Hour" className="h-9 w-[76px] text-xs">
          <SelectValue placeholder="Hour" />
        </SelectTrigger>
        <SelectContent
          position="popper"
          align="start"
          className="max-h-60 [&_[data-radix-select-viewport]]:max-h-52"
        >
          {Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map(
            (h) => (
              <SelectItem key={h} value={h}>
                {h}
              </SelectItem>
            ),
          )}
        </SelectContent>
      </Select>
      <span aria-hidden className="text-muted-foreground">
        :
      </span>
      <Select
        disabled={disabled}
        value={minute || ''}
        onValueChange={(v) => onChange(`${hour || '00'}:${v}`)}
      >
        <SelectTrigger aria-label="Minute" className="h-9 w-[76px] text-xs">
          <SelectValue placeholder="Min" />
        </SelectTrigger>
        <SelectContent
          position="popper"
          align="start"
          className="max-h-60 [&_[data-radix-select-viewport]]:max-h-52"
        >
          {Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')).map(
            (m) => (
              <SelectItem key={m} value={m}>
                {m}
              </SelectItem>
            ),
          )}
        </SelectContent>
      </Select>
      {value && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7"
          aria-label="Remove time"
          onClick={() => onChange('')}
        >
          <X className="size-3.5" />
        </Button>
      )}
    </fieldset>
  );
}
