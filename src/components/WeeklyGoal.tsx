import { useState, type SubmitEvent } from 'react';
import { toast } from 'sonner';
import { useStore } from '../store';
import { dateLabel, shiftDay } from '../lib/dates';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';

export function WeeklyGoal({ week }: { week: string }) {
  const store = useStore();
  const goal = store.weeklyGoals.find((item) => item.weekStart === week);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(goal?.title ?? '');
  const linked = store.tasks.filter(
    (task) => task.goalWeek === week && !task.cancelledAt,
  );
  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (await store.saveWeeklyGoal(week, title.trim())) {
      setEditing(false);
      toast.success(title.trim() ? 'Weekly goal saved' : 'Weekly goal cleared');
    }
  }
  return (
    <section
      aria-label="Weekly goal"
      className="my-4 rounded-lg border border-border bg-card px-4 py-3"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-muted-foreground">
          Weekly goal · {dateLabel(week)} – {dateLabel(shiftDay(week, 6))}
        </p>
        {!editing && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7"
            onClick={() => {
              setTitle(goal?.title ?? '');
              setEditing(true);
            }}
          >
            {goal?.title ? 'Edit goal' : 'Set goal'}
          </Button>
        )}
      </div>
      {editing ? (
        <form onSubmit={save} className="mt-2 flex flex-wrap gap-2">
          <Label htmlFor="weekly-goal-title" className="sr-only">
            Weekly goal
          </Label>
          <Input
            id="weekly-goal-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={300}
            placeholder="What do you want to achieve this week?"
            className="min-w-0 flex-1"
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setEditing(false)}
          >
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={store.busy}>
            Save goal
          </Button>
        </form>
      ) : (
        <>
          <p
            className={`mt-1 text-sm ${goal?.title ? 'font-medium' : 'text-muted-foreground'}`}
          >
            {goal?.title || 'Choose one outcome to focus on this week.'}
          </p>
          {goal?.title && (
            <p className="mt-2 text-xs text-muted-foreground">
              {linked.filter((task) => task.done).length} of {linked.length}{' '}
              linked tasks complete · Link tasks from their Plan settings.
            </p>
          )}
        </>
      )}
    </section>
  );
}
