import { eq } from 'drizzle-orm';
import { weeklyFocus } from '@/db/schema';
import { isWeek } from '@/lib/tasks';
import { handle } from '../_lib/handler';
import { fail, readJson } from '../_lib/http';

export function GET(request: Request) {
  return handle(request, async ({ db }) => {
    const week = new URL(request.url).searchParams.get('week');
    if (!isWeek(week) || week === 'someday') fail('Choose a valid week.');
    const focus = await db
      .select()
      .from(weeklyFocus)
      .where(eq(weeklyFocus.week, week))
      .get();
    return Response.json({ statement: focus?.statement ?? '' });
  });
}

export function PUT(request: Request) {
  return handle(request, async ({ db }) => {
    const value = await readJson(request);
    if (!isWeek(value.week) || value.week === 'someday')
      fail('Choose a valid week.');
    if (typeof value.statement !== 'string' || value.statement.length > 1000)
      fail('Keep the weekly focus under 1000 characters.');
    const statement = value.statement.trim();
    await db
      .insert(weeklyFocus)
      .values({
        week: value.week,
        statement,
        updatedAt: new Date().toISOString(),
      })
      .onConflictDoUpdate({
        target: weeklyFocus.week,
        set: { statement, updatedAt: new Date().toISOString() },
      })
      .run();
    return Response.json({ statement });
  });
}
