'use client';
import { useState } from 'react';
import { Button } from '@/src/components/ui/button';
import { Label } from '@/src/components/ui/label';
import { Textarea } from '@/src/components/ui/textarea';
import { Check } from '@/src/components/ui/icons';
import { dayKey, dateLabel, weekStart } from '@/src/lib/dates';
import {
  useJournalOwner,
  useJournalReviews,
  useJournalStatus,
  useJournalWeek,
} from './journal-queries';
import {
  journalRead,
  journalSave,
  type JournalReviewData,
} from './journal-api';
import {
  journalDirtyKeys,
  clearJournalDraft,
  journalDraft,
  setJournalDraft,
  waitJournalSaves,
} from './journal-session';
import { CarryLinks } from './CarryLinks';
import { JournalEditors, type JournalEdit } from './JournalEditors';
import { JournalChoice } from './WritingDialog';
import { JournalQueryState } from './QueryState';
import { JournalAction } from './JournalAction';
import { IncludeTasks } from './IncludeTasks';
import type { JournalReview, JournalWeekData } from './domain';

export function ReviewSpread({
  type,
  start,
}: {
  type: 'week' | 'month';
  start: string;
}) {
  const query = useJournalReviews(type, start);
  if (!query.data)
    return <JournalQueryState error={query.error} retry={query.refetch} />;
  return <ReviewBody type={type} start={start} data={query.data} />;
}
function ReviewBody({
  type,
  start,
  data,
}: {
  type: 'week' | 'month';
  start: string;
  data: JournalReviewData;
}) {
  const owner = useJournalOwner();
  const status = useJournalStatus();
  const latest = data.revisions[0];
  const [version, setVersion] = useState(
    latest ? String(latest.revision) : 'live',
  );
  const frozen =
    version === 'live'
      ? null
      : data.revisions.find((row) => String(row.revision) === version);
  const snapshot = frozen?.snapshot ?? data.live;
  const live = !frozen;
  const key = `${owner}:review:${type}:${start}`;
  const [draft, setDraft] = useState(() =>
    journalDraft(key, {
      progressed: latest?.progressed ?? '',
      didNot: latest?.didNot ?? '',
      change: latest?.change ?? '',
      error: '',
    }),
  );
  const [saving, setSaving] = useState(false);
  const [edit, setEdit] = useState<JournalEdit | null>(null);
  const [entryWeek, setEntryWeek] = useState(
    type === 'week' ? start : weekStart(dayKey()),
  );
  const editorQuery = useJournalWeek(entryWeek);
  const [importing, setImporting] = useState(false);
  function update(field: 'progressed' | 'didNot' | 'change', text: string) {
    const next = { ...draft, [field]: text, error: '' };
    setDraft(next);
    setJournalDraft(key, next, true);
  }
  async function save(reviewStatus: 'draft' | 'closed') {
    setSaving(true);
    try {
      if (journalDirtyKeys().some((draftKey) => draftKey !== key))
        throw new Error(
          'Save or discard your other writing drafts before saving a review.',
        );
      await waitJournalSaves();
      await journalSave<JournalReview>(
        owner,
        `review:${type}:${start}`,
        '/reviews',
        'POST',
        {
          periodType: type,
          periodStart: start,
          expectedRevision: latest?.revision ?? 0,
          revise: latest?.status === 'closed',
          status: reviewStatus,
          progressed: draft.progressed,
          didNot: draft.didNot,
          change: draft.change,
        },
      );
      clearJournalDraft(key);
      setVersion(String((latest?.revision ?? 0) + 1));
    } catch (error) {
      const next = {
        ...draft,
        error:
          error instanceof Error ? error.message : 'Could not save the review.',
      };
      setDraft(next);
      setJournalDraft(key, next, true);
    } finally {
      setSaving(false);
    }
  }
  function open(edit: JournalEdit, week: string) {
    setEntryWeek(week);
    setEdit(edit);
  }
  const plannedIds = new Set(snapshot.outcomes.map((row) => row.id));
  const outside = snapshot.records.filter(
    (row) =>
      !row.withdrawnAt &&
      !plannedIds.has(row.outcomeId ?? '') &&
      !snapshot.dayNotes.some((note) => note.id === row.dayNoteId),
  );
  const ids = [
    ...new Set([
      ...Object.keys(snapshot.originals),
      ...snapshot.outcomes.map((row) => row.id),
    ]),
  ];
  const otherDrafts =
    status.dirty > 0 && journalDirtyKeys().some((draftKey) => draftKey !== key);
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <JournalChoice
          label="Review version"
          value={version}
          onChange={setVersion}
          options={[
            {
              value: 'live',
              label: latest ? 'Revise with current writing' : 'Current writing',
            },
            ...data.revisions.map((row) => ({
              value: String(row.revision),
              label: `Version ${row.revision} · ${row.status} · ${new Date(row.savedAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}`,
            })),
          ]}
        />
        {latest && (
          <Button variant="ghost" onClick={() => setVersion('live')}>
            {data.newChanges
              ? 'New changes since review · Revise'
              : latest.status === 'draft'
                ? 'Continue draft'
                : 'Revise review'}
          </Button>
        )}
      </div>
      {frozen && (
        <p className="mb-6 text-xs text-muted-foreground">
          Saved {frozen.status} · Version {frozen.revision}. This reading spread
          preserves the writing and decisions from that save.
        </p>
      )}
      {snapshot.focus && (
        <section className="mb-8 border-y border-border py-4">
          <h2 className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">
            Original monthly focus
          </h2>
          <p className="text-lg">
            {snapshot.focus.originalFocus || 'No focus set'}
          </p>
          {snapshot.focus.focus !== snapshot.focus.originalFocus && (
            <p className="mt-2 text-sm text-muted-foreground">
              Current: {snapshot.focus.focus}
            </p>
          )}
        </section>
      )}
      <div className="mb-2 grid grid-cols-2 gap-8 text-xs uppercase tracking-wider text-muted-foreground max-[760px]:hidden">
        <h2>Intended</h2>
        <h2>What happened</h2>
      </div>
      <section aria-label="Intentions and evidence">
        {ids.map((id) => {
          const outcome = snapshot.outcomes.find((row) => row.id === id);
          const original = snapshot.originals[id];
          const evidence = snapshot.records.filter(
            (row) =>
              !row.withdrawnAt &&
              (row.outcomeId === id ||
                snapshot.dayNotes.some(
                  (note) => note.id === row.dayNoteId && note.outcomeId === id,
                )),
          );
          return (
            <article
              key={id}
              className="grid grid-cols-2 gap-8 border-t border-border py-5 max-[760px]:grid-cols-1 max-[760px]:gap-4 [overflow-wrap:anywhere]"
            >
              <div>
                <p className="mb-1 text-xs text-muted-foreground">
                  {!original
                    ? 'Draft intention'
                    : original.addedLater
                      ? 'Added later'
                      : 'Original intention'}
                  {type === 'month' && outcome
                    ? ` · Week of ${dateLabel(outcome.weekStart)}`
                    : ''}
                </p>
                <h3 className="text-base font-medium leading-7">
                  {original?.title ?? outcome?.title}
                </h3>
                {original && outcome?.title !== original.title && outcome && (
                  <p className="mt-1 text-sm text-muted-foreground">
                    Current: {outcome.title}
                  </p>
                )}
                <p className="mt-2 text-xs text-muted-foreground">
                  {outcome?.state ?? 'Removed from live plan'}
                </p>
                {outcome && (
                  <CarryLinks item={outcome} weeks={snapshot.relatedWeeks} />
                )}
                {live && outcome?.state === 'intended' && (
                  <div className="mt-3 flex flex-wrap gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        open({ kind: 'resolve', outcome }, outcome.weekStart)
                      }
                    >
                      Carry forward / Let go
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        open(
                          { kind: 'achievement', outcomeId: outcome.id },
                          outcome.weekStart,
                        )
                      }
                    >
                      Mark achieved
                    </Button>
                  </div>
                )}
              </div>
              <div className="space-y-3">
                {evidence.length ? (
                  evidence.map((row) => (
                    <div key={row.id}>
                      <p className="text-sm leading-6">
                        {row.kind === 'progress' ? (
                          <span className="mr-2 text-xs text-muted-foreground">
                            Progress
                          </span>
                        ) : (
                          <span className="mr-2 text-xs text-success">
                            <Check className="mr-1 inline size-3" />
                            Done
                          </span>
                        )}
                        {row.title}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Actual · {dateLabel(row.actualDate)}
                      </p>
                      {row.detail && (
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-6">
                          {row.detail}
                        </p>
                      )}
                      {live && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            open(
                              { kind: 'record', record: row },
                              outcome?.weekStart ?? weekStart(row.actualDate),
                            )
                          }
                        >
                          Correct record
                        </Button>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">No record yet</p>
                )}
              </div>
            </article>
          );
        })}
        {!ids.length && (
          <p className="py-6 text-sm text-muted-foreground">
            No intentions written for this period.
          </p>
        )}
      </section>
      {live && snapshot.draftIds.length > 0 && (
        <div className="my-5 flex flex-wrap gap-2">
          {[
            ...new Set(
              snapshot.outcomes
                .filter((row) => snapshot.draftIds.includes(row.id))
                .map((row) => row.weekStart),
            ),
          ].map((week) => (
            <JournalAction
              key={week}
              action={async () => {
                const data = await journalRead<JournalWeekData>(
                  '/weeks/' + week,
                );
                return journalSave(
                  owner,
                  'week:' + week,
                  `/weeks/${week}/intentions`,
                  'PUT',
                  {
                    expectedRevision: data.week.revision,
                    setIntentions: true,
                    outcomes: [],
                  },
                );
              }}
            >
              Set intentions · Week of {dateLabel(week)}
            </JournalAction>
          ))}
        </div>
      )}
      <section className="mt-8" aria-label="Original day notes">
        <h2 className="mb-4 text-sm font-medium">Original day notes</h2>
        {snapshot.dayNotes.map((row) => (
          <div
            key={row.id}
            className="grid grid-cols-2 gap-8 border-t border-border py-4 max-[760px]:grid-cols-1 max-[760px]:gap-3 [overflow-wrap:anywhere]"
          >
            <div>
              <p className="text-sm leading-6">{row.originalTitle}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Originally {dateLabel(row.originalDate)} · {row.state}
                {row.date !== row.originalDate &&
                  ` · Moved to ${dateLabel(row.date)}`}
              </p>
              <CarryLinks item={row} weeks={snapshot.relatedWeeks} />
              {live && row.state === 'open' && (
                <Button
                  className="mt-2"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    open({ kind: 'resolve', note: row }, row.weekStart)
                  }
                >
                  Carry forward / Let go
                </Button>
              )}
            </div>
            <div className="space-y-3">
              {snapshot.records
                .filter(
                  (record) =>
                    record.dayNoteId === row.id && !record.withdrawnAt,
                )
                .map((record) => (
                  <div key={record.id}>
                    <p className="text-sm leading-6">
                      {record.kind === 'progress' ? 'Progress: ' : '✓ Done: '}
                      {record.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Actual · {dateLabel(record.actualDate)}
                    </p>
                    {record.detail && (
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6">
                        {record.detail}
                      </p>
                    )}
                    {live && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          open({ kind: 'record', record }, row.weekStart)
                        }
                      >
                        Correct record
                      </Button>
                    )}
                  </div>
                ))}
              {!snapshot.records.some(
                (record) => record.dayNoteId === row.id && !record.withdrawnAt,
              ) && (
                <p className="text-sm text-muted-foreground">No record yet</p>
              )}
            </div>
          </div>
        ))}
        {!snapshot.dayNotes.length && (
          <p className="text-sm text-muted-foreground">No dated plan notes.</p>
        )}
      </section>
      <section className="mt-8" aria-label="Outside the plan">
        <h2 className="mb-4 text-sm font-medium">Outside the plan</h2>
        {outside.map((row) => (
          <div
            key={row.id}
            className="border-t border-border py-4 [overflow-wrap:anywhere]"
          >
            <p className="text-sm leading-6">
              {row.kind === 'progress' ? 'Progress: ' : '✓ Done: '}
              {row.title}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Actual · {dateLabel(row.actualDate)}
            </p>
            {row.detail && (
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6">
                {row.detail}
              </p>
            )}
            {live && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  open(
                    { kind: 'record', record: row },
                    weekStart(row.actualDate),
                  )
                }
              >
                Correct record
              </Button>
            )}
          </div>
        ))}
        {!outside.length && (
          <p className="text-sm text-muted-foreground">
            No unassociated records.
          </p>
        )}
      </section>
      {snapshot.earlierNotes &&
        (snapshot.earlierNotes.plan || snapshot.earlierNotes.review) && (
          <section className="mt-8 border-t border-border pt-5">
            <h2 className="mb-4 text-sm font-medium">
              Earlier notes at this save
            </h2>
            {(['plan', 'review'] as const).map(
              (kind) =>
                snapshot.earlierNotes?.[kind] && (
                  <details key={kind} className="mb-3">
                    <summary className="cursor-pointer text-xs text-muted-foreground">
                      Weekly {kind}
                    </summary>
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-7">
                      {snapshot.earlierNotes[kind]}
                    </p>
                  </details>
                ),
            )}
          </section>
        )}
      {snapshot.weekReflections.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-4 text-sm font-medium">Saved weekly reflections</h2>
          {snapshot.weekReflections.map((row) => (
            <article
              key={row.weekStart}
              className="border-t border-border py-4"
            >
              <h3 className="mb-3 text-xs text-muted-foreground">
                Week of {dateLabel(row.weekStart)} · Version {row.revision}
              </h3>
              <p className="whitespace-pre-wrap text-sm leading-6">
                {row.progressed}
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6">
                {row.didNot}
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6">
                {row.change}
              </p>
            </article>
          ))}
        </section>
      )}
      {live && (
        <div className="my-8 flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() =>
              open(
                { kind: 'record' },
                type === 'week' ? start : weekStart(dayKey()),
              )
            }
          >
            Record something accomplished
          </Button>
          <Button variant="ghost" onClick={() => setImporting(true)}>
            Include completed tasks
          </Button>
        </div>
      )}
      <section
        className="mt-8 border-t border-border pt-6"
        aria-label={
          type === 'month' ? 'Monthly reflection' : 'Weekly reflection'
        }
      >
        <h2 className="mb-5 text-sm font-medium">
          {type === 'month' ? 'Monthly reflection' : 'Weekly reflection'}
        </h2>
        {(['progressed', 'didNot', 'change'] as const).map((field, index) => (
          <div key={field} className="mb-5 space-y-2">
            <Label htmlFor={'reflection-' + field}>
              {
                ['What progressed?', 'What did not?', 'What will I change?'][
                  index
                ]
              }
            </Label>
            {live ? (
              <Textarea
                id={'reflection-' + field}
                value={draft[field]}
                maxLength={10000}
                disabled={saving}
                className="min-h-24 text-base leading-7"
                onChange={(event) => update(field, event.target.value)}
              />
            ) : (
              <p className="min-h-8 whitespace-pre-wrap text-sm leading-7">
                {frozen?.[field] || '—'}
              </p>
            )}
          </div>
        ))}
        {draft.error && live && (
          <p role="alert" className="mb-4 text-sm text-destructive-foreground">
            {draft.error} Your reflection is kept.
          </p>
        )}
        {otherDrafts && live && (
          <p className="mb-4 text-xs text-muted-foreground">
            Save or discard your other writing drafts before saving this review.
          </p>
        )}
        {live && (
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              disabled={saving || otherDrafts}
              onClick={() => void save('draft')}
            >
              Save draft
            </Button>
            <Button
              disabled={saving || otherDrafts}
              onClick={() => void save('closed')}
            >
              {saving ? 'Saving…' : 'Save review'}
            </Button>
          </div>
        )}
      </section>
      {edit &&
        (editorQuery.data ? (
          <JournalEditors
            edit={edit}
            data={editorQuery.data}
            onClose={() => setEdit(null)}
          />
        ) : (
          <JournalQueryState
            error={editorQuery.error}
            retry={editorQuery.refetch}
          />
        ))}
      {importing && <IncludeTasks onClose={() => setImporting(false)} />}
    </>
  );
}
