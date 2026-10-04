import { env } from 'cloudflare:workers';
import { identity, route } from '@/src/app/api/_lib/api';
import { ApiError, readJson } from '@/src/app/api/_lib/http';
import { listWeeklyGoals, saveWeeklyGoal } from '@/src/app/api/_lib/resources';
import { weeklyGoalWriteSchema } from '@/src/types';

export const GET = (request: Request) =>
  route(request, async () => {
    const user = await identity(request);
    return Response.json({ goals: await listWeeklyGoals(env.DB, user.id) });
  });
export const PUT = (request: Request) =>
  route(request, async () => {
    const user = await identity(request);
    const parsed = weeklyGoalWriteSchema.safeParse(await readJson(request));
    if (!parsed.success) throw new ApiError(400, 'Invalid weekly goal.');
    return Response.json({
      goal: await saveWeeklyGoal(
        env.DB,
        user.id,
        parsed.data.weekStart,
        parsed.data.title,
      ),
    });
  });
