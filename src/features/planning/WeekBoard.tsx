import type { ReactNode } from 'react';
import { dateLabel } from '@/src/lib/dates';
import { MonthGrid } from './MonthGrid';
import { PlanBox } from './PlanBox';
import { rangeLabel, rangeOf, overlaps } from './domain';

export function WeekBoard(
  props: Parameters<typeof MonthGrid>[0] & {
    mobile: boolean;
    composer?: ReactNode;
  },
) {
  if (!props.mobile)
    return (
      <MonthGrid
        {...props}
        items={props.items.filter(
          (i) => props.doneMode || i.intendedAnchorKind === 'dates',
        )}
      />
    );
  const visible = props.items.filter((i) =>
    props.doneMode
      ? i.disposition === 'done' && i.completedOn === props.selectedDay
      : i.intendedAnchorKind === 'dates' &&
        (i.disposition === 'open' || i.disposition === 'done') &&
        overlaps(
          i.intendedStart,
          i.intendedEnd,
          props.selectedDay,
          props.selectedDay,
        ),
  );
  return (
    <>
      <MonthGrid {...props} items={[]} composer={undefined} />
      {props.composer}
      <section className="mt-5 space-y-3" aria-label="Selected day plans">
        <h2 className="text-sm font-medium">{dateLabel(props.selectedDay)}</h2>
        {visible.map((item) => (
          <div key={item.id}>
            <PlanBox
              item={item}
              onOpen={props.onOpen}
              doneMode={props.doneMode}
              busy={!!props.busy[item.id]}
            />
            <p className="mt-1 px-2 text-xs text-muted-foreground">
              {rangeLabel(rangeOf(item))}
            </p>
          </div>
        ))}
        {!visible.length && (
          <p className="text-sm text-muted-foreground">Room to make a plan.</p>
        )}
      </section>
    </>
  );
}
