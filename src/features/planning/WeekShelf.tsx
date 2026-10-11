import { PlanBox } from './PlanBox';
import { Button } from '@/src/components/ui/button';
import { rangeLabel, rangeOf, type PlanningItem } from './domain';
import type { CalendarInteraction } from './calendar-interaction';

export function WeekShelf({
  items,
  onOpen,
  onAdd,
  interaction,
  busy,
}: {
  items: PlanningItem[];
  onOpen: (id: string) => void;
  onAdd: () => void;
  interaction: CalendarInteraction;
  busy: Record<string, number>;
}) {
  const weekItems = items
    .filter(
      (i) =>
        i.intendedAnchorKind === 'weeks' &&
        (i.disposition === 'open' || i.disposition === 'done'),
    )
    .sort(
      (a, b) =>
        Number(a.kind === 'work') - Number(b.kind === 'work') ||
        a.position - b.position,
    );
  return (
    <section
      aria-label="Outcomes this week"
      className="mb-6 border-y border-border py-4"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-medium">Outcomes this week</h2>
        <Button variant="ghost" size="sm" onClick={onAdd}>
          + Outcome
        </Button>
      </div>
      {!weekItems.length && (
        <p className="text-sm text-muted-foreground">
          A few outcomes are enough. What would make this week worthwhile?
        </p>
      )}
      <div className="grid gap-2 sm:grid-cols-3">
        {weekItems.map((item) => (
          <div key={item.id} className="min-w-0">
            <PlanBox
              item={item}
              onOpen={onOpen}
              interaction={interaction}
              busy={!!busy[item.id]}
            />
            <p className="mt-1 px-2 text-[11px] text-muted-foreground">
              {item.kind === 'work' ? 'Week work · ' : ''}
              {rangeLabel(rangeOf(item))}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
