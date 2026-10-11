import { useState, type SubmitEvent } from 'react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { AppDialog } from '@/src/components/AppDialog';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Textarea } from '@/src/components/ui/textarea';
import { Label } from '@/src/components/ui/label';
import { Checkbox } from '@/src/components/ui/checkbox';
import { dayKey, shiftDay } from '@/src/lib/dates';
import { useMobilePlanning } from '../workspace/WorkspaceShell';
import {
  ErrorFeedback,
  OutcomeField,
  RangeFields,
  useOperationId,
} from './editor-fields';
import {
  dayDistance,
  rangeLabel,
  rangeOf,
  rangeSchema,
  validDate,
  type PlanKind,
  type PlanRange,
  type PlanningItem,
} from './domain';
import { usePlanningMutations } from './planning-queries';

export function RangePicker({
  item,
  initialRange,
  items,
  onClose,
  initialTitle = '',
  initialNotes = '',
  initialKind,
  doneMode = false,
}: {
  item?: PlanningItem;
  initialRange: PlanRange;
  items: PlanningItem[];
  onClose: () => void;
  initialTitle?: string;
  initialNotes?: string;
  initialKind?: PlanKind;
  doneMode?: boolean;
}) {
  const [title, setTitle] = useState(item?.title ?? initialTitle),
    [notes, setNotes] = useState(item?.notes ?? initialNotes);
  const [kind, setKind] = useState<PlanKind>(
    item?.kind ??
      initialKind ??
      (initialRange.anchorKind === 'weeks' ? 'outcome' : 'work'),
  );
  const [range, setRange] = useState(initialRange),
    [parentOutcomeId, setParentOutcomeId] = useState(
      item?.parentOutcomeId ?? null,
    );
  const [completedOn, setCompletedOn] = useState(item?.completedOn ?? dayKey());
  const [mode, setMode] = useState<'move' | 'resize' | 'change-anchor'>(() => {
    const current = item && rangeOf(item);
    if (!current) return 'move';
    if (current.anchorKind !== initialRange.anchorKind) return 'change-anchor';
    return dayDistance(current.start, current.end) ===
      dayDistance(initialRange.start, initialRange.end)
      ? 'move'
      : 'resize';
  });
  const [selectedSupport, setSelectedSupport] = useState<string[]>([]);
  const [saving, setSaving] = useState(false),
    [error, setError] = useState<string | null>(null);
  const { write, mutateItem } = usePlanningMutations(),
    operation = useOperationId();
  const client = useQueryClient(),
    mobile = useMobilePlanning();
  const open = item?.disposition === 'open';
  const supports = items.filter(
    (i) => i.parentOutcomeId === item?.id && i.disposition === 'open',
  );
  const originalRange = item && rangeOf(item);
  const rangeChanged =
    !!item && JSON.stringify(range) !== JSON.stringify(originalRange);
  async function submit(action: 'save' | 'done' | 'drop' | 'reopen') {
    if (saving || !title.trim()) return;
    if (
      action === 'save' &&
      (!item || rangeChanged) &&
      !rangeSchema.safeParse(range).success
    ) {
      setError(
        'Choose a valid inclusive range. Whole weeks run Monday through Sunday.',
      );
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (!item)
        await write(
          'create',
          'items',
          operation({
            ...range,
            title: title.trim(),
            notes,
            kind,
            parentOutcomeId: kind === 'work' ? parentOutcomeId : null,
          }),
        );
      else if (action !== 'save') {
        const result = await mutateItem(
          item,
          `items/${item.id}/resolve`,
          operation({
            expectedRevision: item.revision,
            action,
            ...(action === 'done' ? { completedOn } : {}),
          }),
          {
            disposition:
              action === 'done'
                ? 'done'
                : action === 'drop'
                  ? 'dropped'
                  : 'open',
            completedOn: action === 'done' ? completedOn : null,
          },
        );
        if (action === 'drop' && result.item) {
          const dropped = result.item;
          toast('Intention dropped', {
            action: {
              label: 'Undo',
              onClick: () => {
                void mutateItem(
                  dropped,
                  `items/${dropped.id}/resolve`,
                  {
                    operationId: crypto.randomUUID(),
                    action: 'reopen',
                  },
                  { disposition: 'open', completedOn: null },
                ).catch((e) =>
                  toast.error(
                    e instanceof Error ? e.message : 'Could not undo.',
                  ),
                );
              },
            },
          });
        }
      } else {
        // Save text first; a range failure retains the draft and the already
        // acknowledged text revision, so Retry doesn't overwrite other work.
        let current = item;
        if (
          title.trim() !== item.title ||
          notes !== item.notes ||
          parentOutcomeId !== item.parentOutcomeId
        ) {
          const result = await mutateItem(
            current,
            `items/${item.id}`,
            operation({
              expectedRevision: current.revision,
              title: title.trim(),
              notes,
              parentOutcomeId: kind === 'work' ? parentOutcomeId : null,
            }),
            { title: title.trim(), notes, parentOutcomeId },
            'PATCH',
          );
          current = result.item!;
        }
        if (rangeChanged)
          await mutateItem(
            current,
            `items/${current.id}/move`,
            operation({
              expectedRevision: current.revision,
              ...range,
              action:
                range.anchorKind !== originalRange?.anchorKind
                  ? 'change-anchor'
                  : mode,
              supporting: selectedSupport.map((id) => ({
                id,
                expectedRevision: supports.find((i) => i.id === id)!.revision,
              })),
            }),
            {
              intendedAnchorKind: range.anchorKind,
              intendedStart: range.start,
              intendedEnd: range.end,
            },
          );
      }
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save. Try again.');
    } finally {
      setSaving(false);
    }
  }
  function changeRange(next: PlanRange) {
    if (item && next.anchorKind !== range.anchorKind) {
      setMode('change-anchor');
      setRange(next);
    } else if (
      item &&
      mode === 'move' &&
      next.start !== range.start &&
      validDate(next.start) &&
      validDate(range.start) &&
      validDate(range.end)
    )
      setRange({
        ...next,
        end: shiftDay(next.start, dayDistance(range.start, range.end)),
      });
    else {
      if (item && next.end !== range.end) setMode('resize');
      setRange(next);
    }
  }
  function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit('save');
  }
  return (
    <AppDialog
      open
      onOpenChange={(value) => {
        if (!value && !saving) onClose();
      }}
      title={
        item ? (item.kind === 'outcome' ? 'Outcome' : 'Work plan') : 'Add plan'
      }
      mobileDrawer={mobile}
      mobileDrawerExpandable
      mobileBodyClassName={mobile ? 'flex flex-col overflow-hidden p-0' : ''}
      className="max-h-[90dvh] max-w-[540px] overflow-y-auto"
    >
      <form
        onSubmit={save}
        className={mobile ? 'flex min-h-0 flex-1 flex-col' : 'space-y-5'}
      >
        <div
          className={
            mobile
              ? 'min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-4'
              : 'space-y-5'
          }
        >
          <Label className="block space-y-2">
            Title
            <Input
              aria-label="Plan title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={300}
              required
              disabled={saving || item?.disposition === 'rescheduled'}
            />
          </Label>
          <Label className="block space-y-2">
            Notes
            <Textarea
              aria-label="Plan notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={10000}
              disabled={saving || item?.disposition === 'rescheduled'}
            />
          </Label>
          {!item && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={saving}
              onClick={() =>
                setKind((k) => (k === 'work' ? 'outcome' : 'work'))
              }
            >
              Create as {kind === 'work' ? 'outcome' : 'work'} · Currently{' '}
              {kind}
            </Button>
          )}
          {(!item || item.wasPlanned) && (
            <div className="space-y-3">
              <p className="text-sm font-medium">Move / Edit range</p>
              {item && open && !doneMode && (
                <div className="flex flex-wrap gap-1">
                  {(['move', 'resize'] as const).map((action) => (
                    <Button
                      key={action}
                      type="button"
                      size="sm"
                      variant={mode === action ? 'secondary' : 'ghost'}
                      aria-pressed={mode === action}
                      disabled={saving}
                      onClick={() => setMode(action)}
                    >
                      {action === 'move' ? 'Move · keep duration' : 'Resize'}
                    </Button>
                  ))}
                </div>
              )}
              <RangeFields
                range={range}
                onChange={changeRange}
                disabled={saving || (!!item && (!open || doneMode))}
              />
            </div>
          )}
          {kind === 'work' && (!item || open) && (
            <OutcomeField
              items={items}
              value={parentOutcomeId}
              onChange={setParentOutcomeId}
              disabled={saving}
            />
          )}
          {item && (
            <p className="text-xs text-muted-foreground break-words">
              Originally: {item.originalTitle} ·{' '}
              {rangeLabel(rangeOf(item, true))}
              {item.carriedFromId && ' · Moved from an earlier week'}
            </p>
          )}
          {rangeChanged && kind === 'outcome' && supports.length > 0 && (
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm">
                Shift supporting work too?
              </legend>
              {supports.map((work) => (
                <Label key={work.id} className="flex items-start gap-2 text-sm">
                  <Checkbox
                    checked={selectedSupport.includes(work.id)}
                    disabled={saving}
                    onCheckedChange={(v) =>
                      setSelectedSupport((ids) =>
                        v
                          ? [...ids, work.id]
                          : ids.filter((id) => id !== work.id),
                      )
                    }
                  />
                  <span className="break-words">
                    {work.title} · {rangeLabel(rangeOf(work))}
                  </span>
                </Label>
              ))}
              <p className="text-xs text-muted-foreground">
                Completed work stays in history. Unselected work stays in place.
              </p>
            </fieldset>
          )}
          {item && (open || item.disposition === 'done') && (
            <Label className="block space-y-2">
              Actual completion date
              <Input
                aria-label="Actual completion date"
                type="date"
                value={completedOn}
                onChange={(e) => setCompletedOn(e.target.value)}
                required
                disabled={saving}
              />
            </Label>
          )}
          <ErrorFeedback
            error={error}
            reload={() =>
              void client.invalidateQueries({ queryKey: ['planning'] })
            }
          />
        </div>
        <div
          className={`flex shrink-0 flex-wrap gap-2 border-t border-border ${mobile ? 'px-5 pt-4 pb-[max(18px,env(safe-area-inset-bottom))]' : 'pt-4'}`}
        >
          {(!item || item.disposition !== 'rescheduled') && (
            <Button type="submit" disabled={saving || !title.trim()}>
              {saving
                ? 'Saving…'
                : error
                  ? 'Retry save'
                  : item
                    ? 'Save changes'
                    : 'Add plan'}
            </Button>
          )}
          {item && open && (
            <>
              <Button
                type="button"
                variant="secondary"
                disabled={saving}
                onClick={() => void submit('done')}
              >
                {kind === 'outcome' ? 'Mark achieved' : 'Mark done'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={saving}
                onClick={() => void submit('drop')}
              >
                Drop
              </Button>
            </>
          )}
          {item?.disposition === 'done' && (
            <>
              <Button
                type="button"
                variant="secondary"
                disabled={saving}
                onClick={() => void submit('done')}
              >
                Correct actual date
              </Button>
              {item.wasPlanned && (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={saving}
                  onClick={() => void submit('reopen')}
                >
                  Undo completion
                </Button>
              )}
            </>
          )}
          {item?.disposition === 'dropped' && (
            <Button
              type="button"
              variant="ghost"
              disabled={saving}
              onClick={() => void submit('reopen')}
            >
              Reopen intention
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            disabled={saving}
            onClick={onClose}
          >
            Cancel
          </Button>
        </div>
      </form>
    </AppDialog>
  );
}
