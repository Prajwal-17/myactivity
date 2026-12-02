import { ApiError } from '@/src/http';
import { findWeeklyNote, updateWeeklyNote } from '@/src/data/resources';
import { getDb } from '@/db';
import { weekStart as startOfWeek } from '@myactivity/shared/domain/dates';
import { weeklyNotePatchSchema } from '@myactivity/shared/domain';
import type { FeatureHandler } from '@/src/feature-handler';

function validWeekStart(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && startOfWeek(value) === value;
}

export const weekGet: FeatureHandler = async ({
  env,
  user,
  params: { id: weekStart },
}) => {
  const db = getDb(env.DB);
  if (!validWeekStart(weekStart))
    throw new ApiError(400, 'Choose a valid Monday for this week.');
  return Response.json({
    weeklyNote: await findWeeklyNote(db, user.id, weekStart),
  });
};

export const weekUpdate: FeatureHandler = async ({
  env,
  user,
  params: { id: weekStart },
  body,
}) => {
  const db = getDb(env.DB);
  if (!validWeekStart(weekStart))
    throw new ApiError(400, 'Choose a valid Monday for this week.');
  const parsed = weeklyNotePatchSchema.safeParse(body);
  if (!parsed.success || Object.keys(parsed.data).length !== 1)
    throw new ApiError(400, 'Update either the weekly plan or review.');
  return Response.json({
    weeklyNote: await updateWeeklyNote(db, user.id, weekStart, parsed.data),
  });
};
