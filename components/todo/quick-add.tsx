'use client';

import { useState } from 'react';
import { CalendarRange, LoaderCircle, Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Kbd } from '@/components/ui/kbd';

export function QuickAdd({
  value,
  placeholder,
  scheduledDate,
  onValueChange,
  onSchedule,
  onCreate,
}: {
  value: string;
  placeholder: string;
  scheduledDate: string | null;
  onValueChange: (value: string) => void;
  onSchedule: () => void;
  onCreate: () => Promise<void>;
}) {
  const [submitting, setSubmitting] = useState(false);
  const canCreate = value.trim().length > 0 && !submitting;

  return (
    <Form
      className="mx-auto my-3 w-[calc(100%-32px)] max-w-[868px] shrink-0"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!canCreate) return;
        setSubmitting(true);
        try {
          await onCreate();
        } finally {
          setSubmitting(false);
        }
      }}
    >
      <div className="group flex h-11 items-center gap-2 rounded-[10px] border border-border bg-surface p-1.5 pl-3 text-muted-foreground shadow-[0_8px_24px_rgba(0,0,0,0.12)] transition-[border-color,background-color,box-shadow] focus-within:border-signal/55 focus-within:bg-surface-raised focus-within:ring-2 focus-within:ring-primary/10 max-[767px]:h-12 max-[767px]:rounded-xl max-[767px]:pl-2.5">
        <Plus
          size={16}
          aria-hidden="true"
          className="shrink-0 transition-colors group-focus-within:text-signal"
        />
        <Input
          id="quick-add"
          aria-label="Add task"
          className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-foreground shadow-none placeholder:text-muted-foreground hover:border-0 focus-visible:border-0 focus-visible:ring-0"
          placeholder={placeholder}
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
        />
        <div className="flex shrink-0 items-center gap-1.5">
          {!value && (
            <Kbd className="mr-0.5 max-[767px]:hidden" aria-hidden="true">
              ⌘K
            </Kbd>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            type="button"
            aria-label={
              scheduledDate
                ? `Scheduled for ${scheduledDate}`
                : 'Schedule new task'
            }
            className={
              scheduledDate
                ? 'w-auto gap-1.5 px-2 text-signal'
                : 'text-muted-foreground hover:text-foreground'
            }
            onClick={onSchedule}
          >
            <CalendarRange size={15} />
            {scheduledDate && (
              <span className="text-xs tabular-nums">
                {scheduledDate.slice(5)}
              </span>
            )}
          </Button>
          {value && (
            <Button
              type="submit"
              size="sm"
              disabled={!canCreate}
              className="h-8 rounded-[7px] px-3 text-xs font-semibold max-[767px]:size-8 max-[767px]:px-0"
              aria-label="Create task"
            >
              {submitting ? (
                <LoaderCircle size={15} className="animate-spin" />
              ) : (
                <>
                  <span className="max-[767px]:hidden">Add</span>
                  <Plus size={16} className="min-[768px]:hidden" />
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </Form>
  );
}
