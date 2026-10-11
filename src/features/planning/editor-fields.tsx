import { useRef } from 'react';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { Button } from '@/src/components/ui/button';
import { shiftDay, weekStart } from '@/src/lib/dates';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/ui/select';
import {
  normalizeRange,
  rangeLabel,
  validDate,
  type PlanRange,
  type PlanningItem,
} from './domain';

export function useOperationId() {
  const operation = useRef({ json: '', id: '' });
  const identify = (body: Record<string, unknown>) => {
    const json = JSON.stringify(body);
    if (operation.current.json !== json)
      operation.current = { json, id: crypto.randomUUID() };
    return { ...body, operationId: operation.current.id };
  };
  identify.reset = () => {
    operation.current = { json: '', id: '' };
  };
  return identify;
}
export function ErrorFeedback({
  error,
  reload,
}: {
  error: string | null;
  reload?: () => void;
}) {
  return error ? (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-2 text-sm text-destructive-foreground"
    >
      <span>{error}</span>
      {reload && (
        <Button type="button" variant="ghost" size="sm" onClick={reload}>
          Reload latest
        </Button>
      )}
    </div>
  ) : null;
}
export function RangeFields({
  range,
  onChange,
  disabled,
}: {
  range: PlanRange;
  onChange: (r: PlanRange) => void;
  disabled?: boolean;
}) {
  const changeDate = (key: 'start' | 'end', value: string) => {
    if (!validDate(value)) {
      onChange({ ...range, [key]: value });
      return;
    }
    const updated = { ...range, [key]: value };
    if (range.anchorKind === 'weeks')
      onChange({
        ...range,
        [key]:
          key === 'start' ? weekStart(value) : shiftDay(weekStart(value), 6),
      });
    else onChange(updated);
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant={range.anchorKind === 'dates' ? 'secondary' : 'ghost'}
          aria-pressed={range.anchorKind === 'dates'}
          disabled={disabled}
          onClick={() => onChange({ ...range, anchorKind: 'dates' })}
        >
          Choose dates
        </Button>
        <Button
          type="button"
          size="sm"
          variant={range.anchorKind === 'weeks' ? 'secondary' : 'ghost'}
          aria-pressed={range.anchorKind === 'weeks'}
          disabled={disabled}
          onClick={() =>
            onChange(normalizeRange(range.start, range.end, 'weeks'))
          }
        >
          Keep in week
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Label className="block min-w-0 space-y-2">
          Start
          <Input
            aria-label="Range start"
            type="date"
            className="min-w-0 w-full"
            disabled={disabled}
            value={range.start}
            onChange={(e) => changeDate('start', e.target.value)}
            required
          />
        </Label>
        <Label className="block min-w-0 space-y-2">
          End
          <Input
            aria-label="Range end"
            type="date"
            className="min-w-0 w-full"
            disabled={disabled}
            value={range.end}
            onChange={(e) => changeDate('end', e.target.value)}
            required
          />
        </Label>
      </div>
      {validDate(range.start) && validDate(range.end) && (
        <p className="text-xs text-muted-foreground">
          {rangeLabel(range)}
          {range.anchorKind === 'weeks' && ' · No specific work day'}
        </p>
      )}
    </div>
  );
}
export function OutcomeField({
  items,
  value,
  onChange,
  disabled,
}: {
  items: PlanningItem[];
  value: string | null;
  onChange: (value: string | null) => void;
  disabled?: boolean;
}) {
  const outcomes = items.filter(
    (i) => i.kind === 'outcome' && i.disposition === 'open',
  );
  return (
    <Label className="block space-y-2">
      Supports outcome
      <Select
        value={value ?? 'none'}
        onValueChange={(v) => onChange(v === 'none' ? null : v)}
        disabled={disabled}
      >
        <SelectTrigger
          aria-label="Supports outcome"
          className="w-full max-w-full"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">Independent work</SelectItem>
          {outcomes.map((i) => (
            <SelectItem key={i.id} value={i.id}>
              {i.title}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Label>
  );
}
