'use client';
import { Calendar } from '@/components/ui/calendar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SelectItem } from '@/components/ui/select';
import { SelectField } from '@/components/ui/select-field';
import { Field, FieldLabel } from '@/components/ui/field';
import { useState } from 'react';
import { Repeat2, Sun, Sunrise, CalendarDays, X } from 'lucide-react';
import { addDays, today, weekStart, validDate } from '@/lib/core/dates';
import type { RepeatRule } from '@/lib/core/types';
import { Modal } from './primitives';
// Bridge date-only strings to the picker's local calendar without UTC conversion.
function calendarDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}
function calendarString(value: Date) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
}
export function ScheduleDialog({
  date,
  time,
  timezone,
  weekStarts = 1,
  onClose,
  onSave,
}: {
  date: string | null;
  time: string | null;
  timezone: string;
  weekStarts?: 0 | 1;
  onClose: () => void;
  onSave: (date: string | null, time: string | null) => void;
}) {
  const now = today(timezone),
    [selected, setSelected] = useState(date ?? now),
    [clock, setClock] = useState(time ?? ''),
    [month, setMonth] = useState((date ?? now).slice(0, 7));
  return (
    <Modal open onClose={onClose} title="Schedule" className="schedule-dialog">
      <div className="date-shortcuts">
        {[
          { name: 'Today', date: now, icon: Sun },
          { name: 'Tomorrow', date: addDays(now, 1), icon: Sunrise },
          {
            name: 'Next week',
            date: addDays(weekStart(now, weekStarts), 7),
            icon: CalendarDays,
          },
        ].map((v) => (
          <Button
            variant="ghost"
            key={v.name}
            onClick={() => {
              setSelected(v.date);
              setMonth(v.date.slice(0, 7));
            }}
          >
            <v.icon size={19} />
            <span>{v.name}</span>
          </Button>
        ))}
      </div>
      <Calendar
        mode="single"
        required
        selected={validDate(selected) ? calendarDate(selected) : undefined}
        month={calendarDate(`${month}-01`)}
        onMonthChange={(d) => setMonth(calendarString(d).slice(0, 7))}
        onSelect={(d) => {
          if (d) setSelected(calendarString(d));
        }}
        weekStartsOn={weekStarts}
        today={calendarDate(now)}
        className="schedule-calendar w-full bg-transparent p-0 [--cell-size:2rem]"
      />
      <Field>
        <FieldLabel htmlFor="schedule-field-0">Date</FieldLabel>
        <Input
          id="schedule-field-0"
          aria-label="Planned date"
          type="date"
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="schedule-field-1">Time</FieldLabel>
        <small>Optional · {timezone}</small>
        <div className="inline-field">
          <Input
            id="schedule-field-1"
            aria-label="Planned time"
            type="time"
            step="60"
            value={clock}
            onChange={(e) => setClock(e.target.value)}
          />
          <Button
            variant="ghost"
            className="icon-button"
            aria-label="Remove time"
            onClick={() => setClock('')}
          >
            <X size={16} />
          </Button>
        </div>
      </Field>
      <div className="modal-actions">
        <Button
          variant="ghost"
          onClick={() => {
            onSave(null, null);
            onClose();
          }}
        >
          Clear date
        </Button>
        <Button
          variant="default"
          className="primary"
          disabled={!validDate(selected)}
          onClick={() => {
            onSave(selected, clock || null);
            onClose();
          }}
        >
          OK
        </Button>
      </div>
    </Modal>
  );
}
const initial: RepeatRule = {
  frequency: 'daily',
  interval: 1,
  weekdays: [],
  monthDay: null,
  ordinal: null,
  endDate: null,
  count: null,
  from: 'scheduled',
};
export function RepeatDialog({
  rule,
  date,
  onClose,
  onSave,
}: {
  rule: RepeatRule | null;
  date: string;
  onClose: () => void;
  onSave: (rule: RepeatRule | null) => void;
}) {
  const [value, setValue] = useState<RepeatRule>(rule ?? initial),
    [preset, setPreset] = useState(rule ? 'custom' : 'daily');
  const patch = (p: Partial<RepeatRule>) => setValue((v) => ({ ...v, ...p }));
  return (
    <Modal open onClose={onClose} title="Repeat">
      <div className="repeat-intro">
        <Repeat2 size={18} />
        <span>Build a little consistency.</span>
      </div>
      <Field>
        <FieldLabel htmlFor="schedule-field-2">Repeat</FieldLabel>
        <SelectField
          id="schedule-field-2"
          value={preset}
          onValueChange={(selectedValue) => {
            const p = selectedValue;
            setPreset(p);
            setValue({
              ...initial,
              frequency:
                p === 'weekdays'
                  ? 'weekly'
                  : p === 'custom'
                    ? 'daily'
                    : (p as RepeatRule['frequency']),
              weekdays: p === 'weekdays' ? [0, 1, 2, 3, 4] : [],
              monthDay: p === 'monthly' ? Number(date.slice(-2)) : null,
            });
          }}
        >
          {['daily', 'weekdays', 'weekly', 'monthly', 'yearly', 'custom'].map(
            (v) => (
              <SelectItem key={v} value={v}>
                {v[0].toUpperCase() + v.slice(1)}
              </SelectItem>
            ),
          )}
        </SelectField>
      </Field>
      <div className="form-row">
        <Field>
          <FieldLabel htmlFor="schedule-field-3">Every</FieldLabel>
          <Input
            id="schedule-field-3"
            aria-label="Repeat interval"
            type="number"
            min={1}
            max={999}
            value={value.interval}
            onChange={(e) => patch({ interval: Number(e.target.value) })}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="schedule-field-4">Unit</FieldLabel>
          <SelectField
            id="schedule-field-4"
            value={value.frequency}
            onValueChange={(selectedValue) => {
              setPreset('custom');
              patch({
                frequency: selectedValue as RepeatRule['frequency'],
                monthDay: null,
                ordinal: null,
              });
            }}
          >
            <SelectItem value="daily">Day(s)</SelectItem>
            <SelectItem value="weekly">Week(s)</SelectItem>
            <SelectItem value="monthly">Month(s)</SelectItem>
            <SelectItem value="yearly">Year(s)</SelectItem>
          </SelectField>
        </Field>
      </div>
      {['weekly', 'monthly'].includes(value.frequency) && (
        <div className="weekday-buttons">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
            <Button
              variant="ghost"
              key={i}
              aria-label={
                [
                  'Monday',
                  'Tuesday',
                  'Wednesday',
                  'Thursday',
                  'Friday',
                  'Saturday',
                  'Sunday',
                ][i]
              }
              aria-pressed={value.weekdays.includes(i)}
              onClick={() =>
                patch({
                  weekdays: value.ordinal
                    ? [i]
                    : value.weekdays.includes(i)
                      ? value.weekdays.filter((v) => v !== i)
                      : [...value.weekdays, i],
                })
              }
            >
              {d}
            </Button>
          ))}
        </div>
      )}
      {value.frequency === 'monthly' && (
        <div className="form-row">
          <Field>
            <FieldLabel htmlFor="schedule-field-5">Monthly rule</FieldLabel>
            <SelectField
              id="schedule-field-5"
              value={value.ordinal === null ? 'date' : 'ordinal'}
              onValueChange={(selectedValue) =>
                patch(
                  selectedValue === 'date'
                    ? {
                        monthDay: Number(date.slice(-2)),
                        ordinal: null,
                        weekdays: [],
                      }
                    : { monthDay: null, ordinal: 1, weekdays: [0] },
                )
              }
            >
              <SelectItem value="date">Day of month</SelectItem>
              <SelectItem value="ordinal">Weekday of month</SelectItem>
            </SelectField>
          </Field>
          {value.ordinal === null ? (
            <Field>
              <FieldLabel htmlFor="schedule-field-6">Day</FieldLabel>
              <Input
                id="schedule-field-6"
                aria-label="Monthly date"
                type="number"
                min={1}
                max={31}
                value={value.monthDay ?? Number(date.slice(-2))}
                onChange={(e) => patch({ monthDay: Number(e.target.value) })}
              />
            </Field>
          ) : (
            <Field>
              <FieldLabel htmlFor="schedule-field-7">Occurrence</FieldLabel>
              <SelectField
                id="schedule-field-7"
                value={value.ordinal}
                onValueChange={(selectedValue) =>
                  patch({ ordinal: Number(selectedValue) })
                }
              >
                {[1, 2, 3, 4, -1].map((v, i) => (
                  <SelectItem key={v} value={v}>
                    {['First', 'Second', 'Third', 'Fourth', 'Last'][i]}
                  </SelectItem>
                ))}
              </SelectField>
            </Field>
          )}
        </div>
      )}
      <Field>
        <FieldLabel htmlFor="schedule-field-8">Repeat from</FieldLabel>
        <SelectField
          id="schedule-field-8"
          value={value.from}
          onValueChange={(selectedValue) =>
            patch({ from: selectedValue as RepeatRule['from'] })
          }
        >
          <SelectItem value="scheduled">Scheduled date</SelectItem>
          <SelectItem value="completion">Completion date</SelectItem>
        </SelectField>
      </Field>
      <Field>
        <FieldLabel htmlFor="schedule-field-9">Ends</FieldLabel>
        <SelectField
          id="schedule-field-9"
          value={
            value.count !== null ? 'count' : value.endDate ? 'date' : 'never'
          }
          onValueChange={(selectedValue) =>
            patch({
              count: selectedValue === 'count' ? 10 : null,
              endDate: selectedValue === 'date' ? date : null,
            })
          }
        >
          <SelectItem value="never">Never</SelectItem>
          <SelectItem value="date">On a date</SelectItem>
          <SelectItem value="count">After a number of occurrences</SelectItem>
        </SelectField>
      </Field>
      {value.endDate !== null && (
        <Input
          aria-label="Repeat end date"
          type="date"
          min={date}
          value={value.endDate}
          onChange={(e) => patch({ endDate: e.target.value })}
        />
      )}{' '}
      {value.count !== null && (
        <Input
          aria-label="Repeat count"
          type="number"
          min={1}
          max={10000}
          value={value.count}
          onChange={(e) => patch({ count: Number(e.target.value) })}
        />
      )}
      <p className="form-hint">
        New occurrences start with unchecked description checkboxes and
        unfinished subtasks. Dates such as the 31st skip months without that
        date.
      </p>
      <div className="modal-actions">
        <Button
          variant="ghost"
          onClick={() => {
            onSave(null);
            onClose();
          }}
        >
          Does not repeat
        </Button>
        <Button
          variant="default"
          className="primary"
          onClick={() => {
            onSave(value);
            onClose();
          }}
        >
          Save
        </Button>
      </div>
    </Modal>
  );
}
