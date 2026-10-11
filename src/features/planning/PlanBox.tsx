import type { CSSProperties } from 'react';
import {
  Check,
  CircleIcon,
  DotsSixVertical,
  FlagBanner,
  ChevronLeft,
  ChevronRight,
} from '@/src/components/ui/icons';
import { rangeLabel, rangeOf, type PlanningItem, type Segment } from './domain';
import type { CalendarInteraction } from './calendar-interaction';

export function PlanBox({
  item,
  segment,
  style,
  onOpen,
  interaction,
  doneMode,
  busy,
}: {
  item: PlanningItem;
  segment?: Segment;
  style?: CSSProperties;
  onOpen: (id: string) => void;
  interaction?: CalendarInteraction;
  doneMode?: boolean;
  busy?: boolean;
}) {
  const primary = segment?.primary ?? true;
  const controls =
    primary && !doneMode && item.disposition === 'open' && interaction;
  return (
    <div
      data-plan-id={item.id}
      style={style}
      className={`group flex min-w-0 items-center gap-0.5 overflow-hidden rounded-lg border bg-card text-xs ${busy ? 'opacity-60' : ''} ${item.disposition === 'done' ? 'border-success/40' : 'border-border'} ${interaction?.box.mode !== 'idle' && interaction?.box.item.id === item.id ? 'ring-1 ring-ring' : ''}`}
    >
      {controls && (
        <button
          type="button"
          aria-label={'Move ' + item.title}
          disabled={busy}
          className="shrink-0 cursor-grab px-0.5 py-2 text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring max-[760px]:hidden"
          onPointerDown={(event) => interaction.beginBox(event, item, 'move')}
          onClick={(event) => {
            if (event.detail === 0) onOpen(item.id);
          }}
        >
          <DotsSixVertical className="size-3" />
        </button>
      )}
      {controls && (
        <button
          type="button"
          aria-label={'Resize start of ' + item.title}
          disabled={busy}
          className="shrink-0 cursor-ew-resize py-2 focus-visible:outline-2 focus-visible:outline-ring max-[760px]:hidden"
          onPointerDown={(event) => interaction.beginBox(event, item, 'start')}
          onClick={(event) => {
            if (event.detail === 0) onOpen(item.id);
          }}
        >
          <ChevronLeft className="size-2.5" />
        </button>
      )}
      <button
        type="button"
        aria-label={`${item.title} · ${item.kind} · ${rangeLabel(rangeOf(item))}${item.disposition === 'done' ? ' · Done ' + item.completedOn : ''}${segment?.continuesBefore ? ' · Continued' : ''}`}
        className="flex min-w-0 flex-1 items-center gap-1 px-1.5 py-2 text-left hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
        onClick={() => onOpen(item.id)}
      >
        {item.disposition === 'done' ? (
          <Check className="size-3 shrink-0 text-success" />
        ) : item.kind === 'outcome' ? (
          <FlagBanner className="size-3 shrink-0 text-muted-foreground" />
        ) : (
          <CircleIcon className="size-2.5 shrink-0 text-muted-foreground" />
        )}
        <span className="truncate">
          {segment?.continuesBefore && '← '}
          {item.title}
          {segment?.continuesAfter && ' →'}
        </span>
        {item.disposition === 'done' && (
          <span className="shrink-0 text-[10px] text-success max-[760px]:hidden">
            Done
          </span>
        )}
      </button>
      {controls && (
        <button
          type="button"
          aria-label={'Resize end of ' + item.title}
          disabled={busy}
          className="shrink-0 cursor-ew-resize py-2 pr-0.5 focus-visible:outline-2 focus-visible:outline-ring max-[760px]:hidden"
          onPointerDown={(event) => interaction.beginBox(event, item, 'end')}
          onClick={(event) => {
            if (event.detail === 0) onOpen(item.id);
          }}
        >
          <ChevronRight className="size-2.5" />
        </button>
      )}
    </div>
  );
}
