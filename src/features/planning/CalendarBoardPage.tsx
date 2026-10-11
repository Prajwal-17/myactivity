'use client';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { AppDialog } from '@/src/components/AppDialog';
import { MarkdownPreview } from '@/src/components/MarkdownPreview';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { ChevronLeft, ChevronRight } from '@/src/components/ui/icons';
import {
  dateLabel,
  dateObject,
  dayKey,
  shiftDay,
  weekStart,
} from '@/src/lib/dates';
import { useStore } from '@/src/store';
import { AccountBoundary } from '../workspace/AccountBoundary';
import { WorkspaceShell, useMobilePlanning } from '../workspace/WorkspaceShell';
import { CuriosityList } from '../curiosity/CuriosityList';
import { ErrorFeedback, useOperationId } from './editor-fields';
import {
  monthSchema,
  monthWindow,
  overlaps,
  rangeLabel,
  rangeOf,
  validDate,
  type PlanKind,
  type PlanRange,
  type PlanningItem,
  type PlanningMonth,
} from './domain';
import {
  usePlanningMutations,
  usePlanningQuery,
  type CalendarData,
} from './planning-queries';
import { useCalendarInteraction } from './calendar-interaction';
import { MonthGrid } from './MonthGrid';
import { WeekShelf } from './WeekShelf';
import { WeekBoard } from './WeekBoard';
import { PlanBox } from './PlanBox';
import { RangeComposer } from './RangeComposer';
import { RangePicker } from './RangePicker';
import { ReviewPanel } from './ReviewPanel';
import { planningRead } from './planning-api';

export function calendarLocation(
  params: { get: (key: string) => string | null },
  today: string,
) {
  const view = params.get('view');
  const month = params.get('month') ?? today.slice(0, 7);
  const week = params.get('week') ?? weekStart(today);
  if (view === 'review') {
    const period = params.get('period') ?? 'week';
    const start =
      params.get('start') ?? (period === 'month' ? month + '-01' : week);
    if (
      !['week', 'month'].includes(period) ||
      !validDate(start) ||
      (period === 'week' ? weekStart(start) !== start : !start.endsWith('-01'))
    )
      return null;
    return {
      view: 'review' as const,
      month: start.slice(0, 7),
      week: weekStart(start),
      period: period as 'week' | 'month',
      start,
    };
  }
  if (view === 'week')
    return validDate(week) && weekStart(week) === week
      ? {
          view: 'week' as const,
          month: week.slice(0, 7),
          week,
          period: 'week' as const,
          start: week,
        }
      : null;
  if ((view && view !== 'month') || !monthSchema.safeParse(month).success)
    return null;
  return {
    view: 'month' as const,
    month,
    week: weekStart(month === today.slice(0, 7) ? today : month + '-01'),
    period: 'month' as const,
    start: month + '-01',
  };
}
type Location = NonNullable<ReturnType<typeof calendarLocation>>;
function MonthlyFocus({ saved }: { saved: PlanningMonth }) {
  const client = useQueryClient();
  const [editing, setEditing] = useState(false),
    [focus, setFocus] = useState(saved.focus),
    [error, setError] = useState<string | null>(null),
    [saving, setSaving] = useState(false);
  const { write } = usePlanningMutations(),
    operation = useOperationId();
  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await write(
        'focus:' + saved.month,
        'months/' + saved.month,
        operation({ focus: focus.trim(), expectedRevision: saved.revision }),
        'PATCH',
      );
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save focus.');
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="mb-5">
      {editing ? (
        <form onSubmit={save} className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <Label className="min-w-0 flex-[1_1_220px] text-xs">
              Monthly focus
              <Input
                aria-label="Monthly focus"
                value={focus}
                onChange={(e) => setFocus(e.target.value)}
                maxLength={1000}
                disabled={saving}
              />
            </Label>
            <Button
              className="self-end"
              size="sm"
              type="submit"
              disabled={saving}
            >
              {saving ? 'Saving…' : error ? 'Retry focus' : 'Save focus'}
            </Button>
            <Button
              className="self-end"
              size="sm"
              variant="ghost"
              type="button"
              disabled={saving}
              onClick={() => setEditing(false)}
            >
              Cancel
            </Button>
          </div>
          <ErrorFeedback
            error={error}
            reload={() =>
              void client.invalidateQueries({ queryKey: ['planning'] })
            }
          />
        </form>
      ) : (
        <div className="flex items-start gap-2">
          <p className="min-w-0 flex-1 break-words text-sm text-muted-foreground">
            <span className="mr-1">Monthly focus:</span>
            <span className="text-foreground">
              {saved.focus || 'One intention for the month'}
            </span>
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFocus(saved.focus);
              setEditing(true);
            }}
          >
            Edit focus
          </Button>
        </div>
      )}
    </div>
  );
}
function CalendarContent({ location }: { location: Location }) {
  const router = useRouter(),
    mobile = useMobilePlanning(),
    client = useQueryClient();
  const { mutateItem, busy } = usePlanningMutations();
  const isWeek =
    location.view === 'week' ||
    (location.view === 'review' && location.period === 'week');
  const query = usePlanningQuery<CalendarData>(
    isWeek ? `weeks/${location.week}` : `month?month=${location.month}`,
  );
  const [doneMode, setDoneMode] = useState(false),
    [selectedDay, setSelectedDay] = useState(
      isWeek
        ? location.week
        : location.month === dayKey().slice(0, 7)
          ? dayKey()
          : location.month + '-01',
    );
  const [editor, setEditor] = useState<{
    id?: string;
    range: PlanRange;
    title?: string;
    notes?: string;
    kind?: PlanKind;
  } | null>(null);
  const [drawer, setDrawer] = useState(false),
    [overflow, setOverflow] = useState<{
      items: PlanningItem[];
      label: string;
    } | null>(null);
  const [failedMove, setFailedMove] = useState<{
    item: PlanningItem;
    range: PlanRange;
    action: 'move' | 'resize';
    operationId: string;
    error: string;
  } | null>(null);
  const items = query.data?.items ?? [];
  const [openError, setOpenError] = useState<string | null>(null);
  const editorItemQuery = usePlanningQuery<{ item: PlanningItem }>(
    'items/' + (editor?.id ?? ''),
    !!editor?.id && !items.some((i) => i.id === editor.id),
  );
  async function moveItem(
    item: PlanningItem,
    range: PlanRange,
    action: 'move' | 'resize',
    operationId = crypto.randomUUID(),
  ) {
    if (busy[item.id]) return;
    setFailedMove(null);
    try {
      await mutateItem(
        item,
        `items/${item.id}/move`,
        { ...range, action, operationId },
        {
          intendedAnchorKind: range.anchorKind,
          intendedStart: range.start,
          intendedEnd: range.end,
        },
      );
    } catch (e) {
      setFailedMove({
        item,
        range,
        action,
        operationId,
        error: e instanceof Error ? e.message : 'Move could not save.',
      });
    }
  }
  async function reloadFailedMove() {
    if (!failedMove) return;
    const failed = failedMove,
      owner = useStore.getState().user?.id;
    try {
      let latest = (
        await planningRead<{ item: PlanningItem }>('items/' + failed.item.id)
      ).item;
      if (latest.carriedToId)
        latest = (
          await planningRead<{ item: PlanningItem }>(
            'items/' + latest.carriedToId,
          )
        ).item;
      if (useStore.getState().user?.id !== owner) return;
      setFailedMove(
        JSON.stringify(rangeOf(latest)) === JSON.stringify(failed.range)
          ? null
          : {
              ...failed,
              item: latest,
              operationId: crypto.randomUUID(),
              error: 'Latest loaded. Your range is still available to retry.',
            },
      );
      await client.invalidateQueries({ queryKey: ['planning', owner] });
    } catch (e) {
      setFailedMove({
        ...failed,
        error: e instanceof Error ? e.message : 'Could not reload plan.',
      });
    }
  }
  const interaction = useCalendarInteraction((item, range, action) => {
    if (
      item.kind === 'outcome' &&
      items.some(
        (i) => i.parentOutcomeId === item.id && i.disposition === 'open',
      )
    )
      setEditor({ id: item.id, range });
    else void moveItem(item, range, action);
  }, setSelectedDay);
  const window = isWeek
    ? { start: location.week, end: shiftDay(location.week, 6) }
    : monthWindow(location.month);
  function navigateMonth(month: string) {
    router.push('/calendar?month=' + month);
  }
  function navigateWeek(week: string) {
    router.push('/calendar?week=' + week + '&view=week');
  }
  function navigateReview(
    period = location.view === 'review'
      ? location.period
      : location.view === 'week'
        ? 'week'
        : 'month',
    start = period === 'week' ? location.week : location.month + '-01',
  ) {
    router.push(`/calendar?period=${period}&start=${start}&view=review`);
  }
  function navigate(amount: number) {
    if (
      location.view === 'week' ||
      (location.view === 'review' && location.period === 'week')
    ) {
      const start = shiftDay(location.week, amount * 7);
      if (location.view === 'review') navigateReview('week', start);
      else navigateWeek(start);
    } else {
      const date = dateObject(location.month + '-01');
      date.setUTCMonth(date.getUTCMonth() + amount);
      const month = dayKey(date).slice(0, 7);
      if (location.view === 'review') navigateReview('month', month + '-01');
      else navigateMonth(month);
    }
  }
  async function onOpen(id: string) {
    setOpenError(null);
    const owner = useStore.getState().user?.id;
    try {
      const local = items.find((i) => i.id === id);
      const item =
        local ??
        (
          await client.query({
            queryKey: ['planning', owner, 'items/' + id],
            queryFn: ({ signal }) =>
              planningRead<{ item: PlanningItem }>('items/' + id, signal),
          })
        ).item;
      if (useStore.getState().user?.id !== owner) return;
      interaction.cancel();
      setOverflow(null);
      setEditor({
        id,
        range: rangeOf(item) ?? {
          anchorKind: 'dates',
          start: item.completedOn!,
          end: item.completedOn!,
        },
      });
    } catch (e) {
      setOpenError(e instanceof Error ? e.message : 'Could not open plan.');
    }
  }
  const composer =
    interaction.selection.mode === 'composing' ? (
      <RangeComposer
        key={JSON.stringify(interaction.selection.range)}
        range={interaction.selection.range}
        onClose={interaction.cancel}
        onEditRange={(title, notes, kind) => {
          if (interaction.selection.mode === 'composing') {
            setEditor({
              range: interaction.selection.range,
              title,
              notes,
              kind,
            });
            interaction.cancel();
          }
        }}
      />
    ) : undefined;
  const gridProps = {
    month: location.month,
    ...window,
    items,
    selectedDay,
    onWeek: navigateWeek,
    onOpen,
    onOverflow: (items: PlanningItem[], label: string) =>
      setOverflow({ items, label }),
    interaction,
    composer,
    doneMode,
    busy,
  };
  const selectedItems = items.filter((i) =>
    doneMode
      ? i.disposition === 'done' && i.completedOn === selectedDay
      : (i.disposition === 'open' || i.disposition === 'done') &&
        overlaps(i.intendedStart, i.intendedEnd, selectedDay, selectedDay),
  );
  const title = isWeek
    ? dateLabel(location.week) + ' – ' + dateLabel(shiftDay(location.week, 6))
    : new Intl.DateTimeFormat('en-US', {
        month: 'long',
        year: 'numeric',
        timeZone: 'Asia/Kolkata',
      }).format(dateObject(location.month + '-01'));
  return (
    <>
      <ErrorFeedback error={openError} />
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight max-[760px]:text-xl">
            {title}
          </h1>
          <div className="flex gap-0.5">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Previous period"
              onClick={() => navigate(-1)}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push('/calendar')}
            >
              Today
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Next period"
              onClick={() => navigate(1)}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
        <nav aria-label="Calendar views" className="flex flex-wrap gap-1">
          {(['month', 'week', 'review'] as const).map((view) => (
            <Button
              key={view}
              variant={view === location.view ? 'secondary' : 'ghost'}
              size="sm"
              aria-pressed={view === location.view}
              onClick={() =>
                view === 'month'
                  ? navigateMonth(location.month)
                  : view === 'week'
                    ? navigateWeek(weekStart(selectedDay))
                    : navigateReview()
              }
            >
              {view[0].toUpperCase() + view.slice(1)}
            </Button>
          ))}
        </nav>
      </header>
      {query.isPending && (
        <output className="py-16 text-sm text-muted-foreground">
          Loading your calendar…
        </output>
      )}
      {query.error && (
        <ErrorFeedback
          error={query.error.message}
          reload={() => void query.refetch()}
        />
      )}
      {query.data && (
        <>
          {location.view !== 'review' && (
            <>
              {location.view === 'month' && query.data.focus && (
                <MonthlyFocus key={location.month} saved={query.data.focus} />
              )}
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant={!doneMode ? 'secondary' : 'ghost'}
                    aria-pressed={!doneMode}
                    onClick={() => {
                      setDoneMode(false);
                      interaction.cancel();
                    }}
                  >
                    Plan
                  </Button>
                  <Button
                    size="sm"
                    variant={doneMode ? 'secondary' : 'ghost'}
                    aria-pressed={doneMode}
                    onClick={() => {
                      setDoneMode(true);
                      interaction.cancel();
                    }}
                  >
                    Done
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDrawer(true)}
                  >
                    Browse curiosity
                  </Button>
                  {!doneMode && (
                    <>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={interaction.selectDates}
                      >
                        Select dates
                      </Button>
                      <Button
                        size="sm"
                        onClick={() =>
                          setEditor({
                            range: {
                              anchorKind: 'dates',
                              start: selectedDay,
                              end: selectedDay,
                            },
                          })
                        }
                      >
                        Add plan
                      </Button>
                    </>
                  )}
                </div>
              </div>
              {interaction.touchSelecting && (
                <output className="mb-3 text-sm text-primary-text">
                  Tap a start and end date, or two week handles.{' '}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={interaction.cancel}
                  >
                    Cancel selection
                  </Button>
                </output>
              )}
              <output className="sr-only" aria-live="polite">
                {interaction.highlighted
                  ? 'Selected: ' + rangeLabel(interaction.highlighted)
                  : 'No range selected'}
              </output>
              {failedMove && (
                <div className="mb-4 space-y-2">
                  <ErrorFeedback
                    error={failedMove.error}
                    reload={() => void reloadFailedMove()}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      void moveItem(
                        failedMove.item,
                        failedMove.range,
                        failedMove.action,
                        failedMove.operationId,
                      )
                    }
                  >
                    Retry range save
                  </Button>
                </div>
              )}
              {location.view === 'week' && !doneMode && (
                <WeekShelf
                  items={items}
                  onOpen={onOpen}
                  onAdd={() =>
                    interaction.compose({
                      anchorKind: 'weeks',
                      start: location.week,
                      end: shiftDay(location.week, 6),
                    })
                  }
                  interaction={interaction}
                  busy={busy}
                />
              )}
              {location.view === 'month' ? (
                <MonthGrid {...gridProps} />
              ) : (
                <WeekBoard {...gridProps} mobile={mobile} />
              )}
              {mobile && location.view === 'month' && (
                <section
                  aria-label="Selected day details"
                  className="mt-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-medium">
                      {dateLabel(selectedDay)}
                    </h2>
                    {!doneMode && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          interaction.compose({
                            anchorKind: 'dates',
                            start: selectedDay,
                            end: selectedDay,
                          })
                        }
                      >
                        Add here
                      </Button>
                    )}
                  </div>
                  {selectedItems.map((item) => (
                    <div key={item.id}>
                      <PlanBox
                        item={item}
                        onOpen={onOpen}
                        doneMode={doneMode}
                        busy={!!busy[item.id]}
                      />
                      <p className="mt-1 px-2 text-xs text-muted-foreground">
                        {rangeLabel(rangeOf(item))}
                      </p>
                    </div>
                  ))}
                  {!selectedItems.length && (
                    <p className="text-sm text-muted-foreground">
                      Room to make a plan.
                    </p>
                  )}
                </section>
              )}
              {!items.some(
                (i) => i.disposition === 'open' || i.disposition === 'done',
              ) && (
                <p className="mt-4 text-sm text-muted-foreground">
                  Select calendar space and write a plan. Dates express an
                  intention, with no deadline.
                </p>
              )}
              <footer className="mt-6 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <Link
                  href="/curiosity"
                  className="rounded-md px-2 py-2 hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
                >
                  Curiosity →
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigateReview()}
                >
                  Review this {location.view === 'week' ? 'week' : 'month'}
                </Button>
                {location.view === 'month' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      navigateReview('week', weekStart(selectedDay))
                    }
                  >
                    Review selected week
                  </Button>
                )}
              </footer>
              {location.view === 'week' &&
                query.data.earlierNotes &&
                (query.data.earlierNotes.plan ||
                  query.data.earlierNotes.review) && (
                  <details className="mt-5 border-t border-border pt-4">
                    <summary className="cursor-pointer text-sm text-muted-foreground">
                      Earlier notes
                    </summary>
                    <div className="mt-4 space-y-4">
                      <MarkdownPreview
                        disabled
                        onToggleTask={() => {}}
                        text={query.data.earlierNotes.plan}
                      />
                      <MarkdownPreview
                        disabled
                        onToggleTask={() => {}}
                        text={query.data.earlierNotes.review}
                      />
                    </div>
                  </details>
                )}
            </>
          )}
          {location.view === 'review' && (
            <ReviewPanel
              key={location.period + location.start}
              type={location.period}
              start={location.start}
              onOpen={onOpen}
            />
          )}
        </>
      )}
      {editor && (
        <RangePicker
          key={editor.id ?? 'new'}
          item={
            editor.id
              ? (items.find((i) => i.id === editor.id) ??
                editorItemQuery.data?.item)
              : undefined
          }
          initialRange={editor.range}
          initialTitle={editor.title}
          initialNotes={editor.notes}
          initialKind={editor.kind}
          items={items}
          onClose={() => setEditor(null)}
          doneMode={doneMode}
        />
      )}
      {drawer && (
        <AppDialog
          open
          onOpenChange={setDrawer}
          title="Curiosity"
          mobileDrawer={mobile}
          mobileDrawerExpandable
          className="max-h-[85dvh] max-w-[640px] overflow-y-auto"
        >
          <CuriosityList exploredWeek={weekStart(selectedDay)} />
        </AppDialog>
      )}
      {overflow && (
        <AppDialog
          open
          onOpenChange={(value) => {
            if (!value) setOverflow(null);
          }}
          title={overflow.label}
          mobileDrawer={mobile}
          className="max-h-[85dvh] max-w-[540px] overflow-y-auto"
        >
          <ul className="space-y-3">
            {overflow.items.map((item) => (
              <li key={item.id}>
                <PlanBox
                  item={items.find((i) => i.id === item.id) ?? item}
                  onOpen={onOpen}
                  doneMode={doneMode}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  {rangeLabel(rangeOf(item))}
                </p>
              </li>
            ))}
          </ul>
        </AppDialog>
      )}
    </>
  );
}
export function CalendarBoardPage() {
  const params = useSearchParams(),
    owner = useStore((s) => s.user?.id);
  const location = calendarLocation(params, dayKey());
  return (
    <AccountBoundary>
      <WorkspaceShell>
        {location ? (
          <CalendarContent
            key={owner + JSON.stringify(location)}
            location={location}
          />
        ) : (
          <div role="alert">
            <p className="mb-4">
              Choose a valid month or Monday-starting week.
            </p>
            <Button asChild>
              <Link href="/calendar">Open current calendar</Link>
            </Button>
          </div>
        )}
      </WorkspaceShell>
    </AccountBoundary>
  );
}
