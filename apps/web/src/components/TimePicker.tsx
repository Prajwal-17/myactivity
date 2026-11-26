import { formatDisplayTime } from '@/src/lib/display-time';
import { Clock, X } from '@/src/components/ui/icons';
import { cn } from '@/src/lib/utils';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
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
  className,
  compact = false,
  clearable = true,
  label = 'Task time',
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
  compact?: boolean;
  clearable?: boolean;
  label?: string;
}) {
  const [storedHour, minute] = value ? value.split(':') : [];
  const hour24 = storedHour ? Number(storedHour) : null;
  const hour = hour24 === null ? '' : String(hour24 % 12 || 12);
  const period = hour24 === null ? '' : hour24 >= 12 ? 'PM' : 'AM';
  function updateHour(nextHour: string, nextPeriod = period || 'AM') {
    const base = Number(nextHour) % 12;
    const next = base + (nextPeriod === 'PM' ? 12 : 0);
    onChange(`${String(next).padStart(2, '0')}:${minute || '00'}`);
  }
  const controls = (
    <fieldset
      className={cn('flex min-w-0 items-center gap-1', !compact && className)}
    >
      <legend className="sr-only">{label}, 12-hour format</legend>
      <Select
        disabled={disabled}
        value={hour || ''}
        onValueChange={(next) => updateHour(next)}
      >
        <SelectTrigger aria-label="Hour" className="h-9 w-[58px] px-2 text-xs">
          <SelectValue placeholder="Hour" />
        </SelectTrigger>
        <SelectContent
          position="popper"
          align="start"
          className="max-h-60 [&_[data-radix-select-viewport]]:max-h-52"
        >
          {Array.from({ length: 12 }, (_, i) => String(i + 1)).map((h) => (
            <SelectItem key={h} value={h}>
              {h}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <span aria-hidden className="text-muted-foreground">
        :
      </span>
      <Select
        disabled={disabled}
        value={minute || ''}
        onValueChange={(next) => {
          const selectedHour = Number(hour || '12') % 12;
          const nextHour = selectedHour + (period === 'PM' ? 12 : 0);
          onChange(`${String(nextHour).padStart(2, '0')}:${next}`);
        }}
      >
        <SelectTrigger
          aria-label="Minute"
          className="h-9 w-[66px] px-2 text-xs"
        >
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
      <Select
        disabled={disabled}
        value={period}
        onValueChange={(next) => updateHour(hour || '12', next)}
      >
        <SelectTrigger
          aria-label="AM or PM"
          className="h-9 w-[62px] px-2 text-xs"
        >
          <SelectValue placeholder="AM" />
        </SelectTrigger>
        <SelectContent position="popper" align="start">
          <SelectItem value="AM">AM</SelectItem>
          <SelectItem value="PM">PM</SelectItem>
        </SelectContent>
      </Select>
      {value && clearable && (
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

  if (!compact) return controls;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn('justify-start', className)}
          aria-label={
            value ? `${label}: ${formatDisplayTime(value)}` : 'Set time'
          }
        >
          <Clock className="size-3.5" />
          {value ? formatDisplayTime(value) : 'Set time'}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={6}
        collisionPadding={12}
        className="w-[min(272px,calc(100vw-24px))] p-3"
        aria-label={`Choose a 12-hour ${label.toLowerCase()}`}
      >
        <p className="mb-2 text-[12px] font-medium">Choose a time</p>
        {controls}
      </PopoverContent>
    </Popover>
  );
}
