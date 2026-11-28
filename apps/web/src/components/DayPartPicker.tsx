import { useStore } from '@/src/store';
import { dayParts, type DayPart } from '@myactivity/shared/domain';

export const dayPartLabels = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
} satisfies Record<DayPart, string>;

export function DayPartPicker({
  value,
  onChange,
}: {
  value: DayPart | null;
  onChange: (value: DayPart | null) => void;
}) {
  const supported = useStore((state) => state.notesReady);
  return (
    <select
      aria-label="Time of day"
      disabled={!supported}
      className="h-9 rounded-md border border-border bg-background px-2 text-sm text-foreground"
      value={value ?? ''}
      onChange={(event) =>
        onChange(dayParts.find((part) => part === event.target.value) ?? null)
      }
    >
      <option value="">Any time</option>
      {dayParts.map((part) => (
        <option key={part} value={part}>
          {dayPartLabels[part]}
        </option>
      ))}
    </select>
  );
}
