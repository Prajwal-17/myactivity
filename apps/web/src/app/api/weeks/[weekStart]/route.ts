import { env } from 'cloudflare:workers';
import { getDb } from '@/db';
import { identity, route } from '@/src/app/api/_lib/api';
import { ApiError, readJson } from '@/src/app/api/_lib/http';
import { findWeeklyNote, updateWeeklyNote } from '@/src/app/api/_lib/resources';
import type { WeekParams } from '@/src/app/api/_lib/route-types';
import { weekStart as startOfWeek } from '@myactivity/shared/domain/dates';
import { weeklyNotePatchSchema } from '@myactivity/shared/domain';

function validWeekStart(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && startOfWeek(value) === value;
}

export const GET = (request: Request, { params }: WeekParams) =>
  route(request, async () => {
    const user = await identity(request);
    const db = getDb(env.DB);
    const { weekStart } = await params;
    if (!validWeekStart(weekStart))
      throw new ApiError(400, 'Choose a valid Monday for this week.');
    return Response.json({
      weeklyNote: await findWeeklyNote(db, user.id, weekStart),
    });
  });

export const PATCH = (request: Request, { params }: WeekParams) =>
  route(request, async () => {
    const user = await identity(request);
    const db = getDb(env.DB);
    const { weekStart } = await params;
    if (!validWeekStart(weekStart))
      throw new ApiError(400, 'Choose a valid Monday for this week.');
    const parsed = weeklyNotePatchSchema.safeParse(await readJson(request));
    if (!parsed.success || Object.keys(parsed.data).length !== 1)
      throw new ApiError(400, 'Update either the weekly plan or review.');
    return Response.json({
      weeklyNote: await updateWeeklyNote(db, user.id, weekStart, parsed.data),
    });
  });
