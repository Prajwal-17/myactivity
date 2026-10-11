import { Fragment, type ReactNode } from 'react';
import { dayKey, shiftDay, weekNumber, weekStart } from '@/src/lib/dates';
import {
  dayDistance,
  overlaps,
  rowSegments,
  type PlanningItem,
} from './domain';
import { PlanBox } from './PlanBox';
import type { CalendarInteraction } from './calendar-interaction';

export function MonthGrid({
  month,
  start,
  end,
  items,
  selectedDay,
  onWeek,
  onOpen,
  onOverflow,
  interaction,
  composer,
  doneMode,
  busy,
}: {
  month: string;
  start: string;
  end: string;
  items: PlanningItem[];
  selectedDay: string;
  onWeek: (start: string) => void;
  onOpen: (id: string) => void;
  onOverflow: (items: PlanningItem[], label: string) => void;
  interaction: CalendarInteraction;
  composer?: ReactNode;
  doneMode: boolean;
  busy: Record<string, number>;
}) {
  const rows = Array.from(
    { length: (dayDistance(start, end) + 1) / 7 },
    (_, i) => shiftDay(start, i * 7),
  );
  const active = items.filter((i) =>
    doneMode
      ? i.disposition === 'done'
      : i.wasPlanned && (i.disposition === 'open' || i.disposition === 'done'),
  );
  return (
    <div aria-label={month + ' calendar'} className="select-none">
      <div className="grid grid-cols-[38px_repeat(7,minmax(0,1fr))] border-b border-border max-[760px]:grid-cols-[26px_repeat(7,minmax(0,1fr))]">
        <span aria-hidden />
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
          <span
            key={day}
            className="py-3 text-center text-xs text-muted-foreground max-[760px]:text-[10px]"
          >
            {day}
          </span>
        ))}
      </div>
      {rows.map((rowStart) => {
        const rowEnd = shiftDay(rowStart, 6);
        const segments = rowSegments(
          active.filter((i) => doneMode || i.intendedAnchorKind === 'dates'),
          rowStart,
          start,
          doneMode,
        );
        const weekItems = doneMode
          ? []
          : active.filter(
              (i) =>
                i.intendedAnchorKind === 'weeks' &&
                overlaps(i.intendedStart, i.intendedEnd, rowStart, rowEnd),
            );
        const shownWeek = weekItems.slice(0, 2);
        const hidden = Array.from(
          new Map(
            [
              ...segments.filter((s) => s.lane >= 3).map((s) => s.item),
              ...weekItems.slice(2),
            ].map((i) => [i.id, i]),
          ).values(),
        );
        const highlight = interaction.highlighted;
        return (
          <Fragment key={rowStart}>
            <div
              className="relative grid grid-cols-[38px_repeat(7,minmax(0,1fr))] border-b border-border pb-3 max-[760px]:grid-cols-[26px_repeat(7,minmax(0,1fr))]"
              data-week-row={rowStart}
            >
              <div className="row-span-2 flex flex-col items-center gap-1 pt-3">
                <button
                  type="button"
                  className="py-1 text-[10px] text-muted-foreground hover:text-primary-text focus-visible:outline-2 focus-visible:outline-ring"
                  aria-label={'Open week of ' + rowStart}
                  onClick={() => onWeek(rowStart)}
                >
                  W{weekNumber(rowStart)}
                </button>
                {!doneMode && (
                  <button
                    type="button"
                    data-calendar-week={rowStart}
                    aria-label={'Select week of ' + rowStart}
                    className="h-7 w-6 rounded border border-border text-xs text-muted-foreground hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-ring"
                    onPointerDown={(event) =>
                      interaction.beginSelection(event, rowStart, 'weeks')
                    }
                    onClick={(event) => {
                      if (
                        event.detail === 0 ||
                        (event.nativeEvent instanceof PointerEvent &&
                          event.nativeEvent.pointerType === 'touch')
                      )
                        interaction.chooseDate(rowStart, 'weeks');
                    }}
                  >
                    ↔
                  </button>
                )}
              </div>
              {Array.from({ length: 7 }, (_, index) => {
                const date = shiftDay(rowStart, index),
                  selected =
                    highlight &&
                    date >= highlight.start &&
                    date <= highlight.end;
                return (
                  <button
                    key={date}
                    type="button"
                    data-calendar-date={date}
                    aria-label={date}
                    aria-pressed={date === selectedDay}
                    onPointerDown={(event) => {
                      if (!doneMode) interaction.beginSelection(event, date);
                    }}
                    onClick={(event) => {
                      if (
                        doneMode ||
                        event.detail === 0 ||
                        (event.nativeEvent instanceof PointerEvent &&
                          event.nativeEvent.pointerType === 'touch')
                      )
                        interaction.chooseDate(date);
                    }}
                    onKeyDown={(event) => {
                      if (!doneMode) interaction.dateKey(event, date);
                    }}
                    className={`min-h-[58px] border-l border-border px-2 pb-5 pt-3 text-left text-sm tabular-nums focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-ring max-[760px]:min-h-[52px] max-[760px]:px-1 max-[760px]:text-xs ${selected ? 'bg-primary-soft text-primary-text ring-1 ring-inset ring-ring' : date === selectedDay ? 'bg-accent/50' : 'hover:bg-accent/40'} ${date.slice(0, 7) !== month ? 'text-subtle-foreground' : ''}`}
                  >
                    <span
                      className={
                        date === dayKey()
                          ? 'font-semibold text-primary-text'
                          : ''
                      }
                    >
                      {Number(date.slice(-2))}
                    </span>
                  </button>
                );
              })}
              <div
                className="col-start-2 col-end-9 grid grid-cols-7 gap-x-1 px-1 max-[760px]:gap-x-0.5"
                style={{
                  gridTemplateRows: `repeat(${Math.max(1, Math.min(3, 1 + Math.max(-1, ...segments.map((s) => s.lane))))}, minmax(30px,auto))`,
                  minHeight: 52,
                }}
              >
                {segments
                  .filter((s) => s.lane < 3)
                  .map((segment) => (
                    <PlanBox
                      key={segment.item.id}
                      item={segment.item}
                      segment={segment}
                      style={{
                        gridColumn: `${dayDistance(rowStart, segment.start) + 1} / ${dayDistance(rowStart, segment.end) + 2}`,
                        gridRow: segment.lane + 1,
                      }}
                      onOpen={onOpen}
                      interaction={interaction}
                      doneMode={doneMode}
                      busy={!!busy[segment.item.id]}
                    />
                  ))}
              </div>
              {shownWeek.length > 0 && (
                <div className="col-start-2 col-end-9 mt-2 space-y-1 px-1">
                  {shownWeek.map((item) => (
                    <div
                      key={item.id}
                      className="flex min-w-0 items-center gap-2"
                    >
                      <span className="text-[10px] text-muted-foreground max-[760px]:hidden">
                        {item.kind === 'outcome' ? 'Outcome' : 'Week work'}
                      </span>
                      <div className="min-w-0 flex-1">
                        <PlanBox
                          item={item}
                          segment={{
                            item,
                            start: rowStart,
                            end: rowEnd,
                            lane: 0,
                            continuesBefore: item.intendedStart! < rowStart,
                            continuesAfter: item.intendedEnd! > rowEnd,
                            primary:
                              rowStart ===
                              weekStart(
                                item.intendedStart! < start
                                  ? start
                                  : item.intendedStart!,
                              ),
                          }}
                          onOpen={onOpen}
                          interaction={interaction}
                          busy={!!busy[item.id]}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {hidden.length > 0 && (
                <button
                  type="button"
                  className="col-start-2 col-end-9 mt-2 justify-self-start px-2 py-1 text-xs text-muted-foreground hover:text-primary-text focus-visible:outline-2 focus-visible:outline-ring"
                  onClick={() =>
                    onOverflow(hidden, 'More plans · Week of ' + rowStart)
                  }
                >
                  +{hidden.length} more
                </button>
              )}
            </div>
            {interaction.selection.mode === 'composing' &&
              weekStart(interaction.selection.range.start) === rowStart &&
              composer}
          </Fragment>
        );
      })}
      {interaction.selection.mode === 'composing' &&
        (interaction.selection.range.start < start ||
          interaction.selection.range.start > end) &&
        composer}
    </div>
  );
}
