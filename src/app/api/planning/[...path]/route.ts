import { env } from 'cloudflare:workers';
import { identity, route } from '@/src/app/api/_lib/api';
import { ApiError, readJson } from '@/src/app/api/_lib/http';
import * as planning from '@/src/app/api/_lib/planning';
import {
  dateSchema,
  monthSchema,
  monthWindow,
  reviewSchema,
} from '@/src/features/planning/domain';
import { shiftDay, weekStart } from '@/src/lib/dates';

function handler(request: Request) {
  return route(request, async () => {
    const user = await identity(request),
      db = env.DB;
    const url = new URL(request.url),
      parts = url.pathname
        .slice('/api/planning/'.length)
        .split('/')
        .map(decodeURIComponent);
    const [resource, id, action] = parts;
    const method = request.method;
    if (parts.length > 3) throw new ApiError(404, 'Planning route not found.');
    if (method === 'GET') {
      if (resource === 'items' && id && parts.length === 2)
        return Response.json({
          item: await planning.findPlan(db, user.id, id),
        });
      if (resource === 'month' && parts.length === 1) {
        const month = planning.parse(
          monthSchema,
          url.searchParams.get('month'),
        );
        const window = monthWindow(month);
        const [focus, items, reviews] = await Promise.all([
          planning.findMonth(db, user.id, month),
          planning.listPlans(db, user.id, window.start, window.end),
          db
            .prepare(
              'SELECT period_type AS periodType, period_start AS periodStart, MAX(revision) AS revision FROM planning_reviews WHERE user_id = ? AND period_start BETWEEN ? AND ? GROUP BY period_type, period_start',
            )
            .bind(user.id, window.start, window.end)
            .all(),
        ]);
        return Response.json({
          focus,
          items,
          window,
          reviews: reviews.results,
        });
      }
      if (resource === 'weeks' && id && parts.length === 2) {
        const start = planning.parse(dateSchema, id);
        if (weekStart(start) !== start)
          throw new ApiError(400, 'Choose a Monday.');
        const [items, reviews, earlierNotes] = await Promise.all([
          planning.listPlans(db, user.id, start, shiftDay(start, 6)),
          planning.listReviews(db, user.id, 'week', start),
          db
            .prepare(
              'SELECT plan, review FROM weekly_notes WHERE user_id = ? AND week_start = ?',
            )
            .bind(user.id, start)
            .first(),
        ]);
        return Response.json({ items, reviews, earlierNotes });
      }
      if (resource === 'curiosity' && parts.length === 1)
        return Response.json({
          items: await planning.listCuriosity(db, user.id),
        });
      if (resource === 'reviews' && parts.length === 1) {
        const periodType = url.searchParams.get('type'),
          periodStart = url.searchParams.get('start');
        const parsed = planning.parse(reviewSchema, {
          periodType,
          periodStart,
          expectedRevision: 0,
          status: 'draft',
          progressed: '',
          didNot: '',
          change: '',
          operationId: 'read',
        });
        const [reviews, preview] = await Promise.all([
          planning.listReviews(
            db,
            user.id,
            parsed.periodType,
            parsed.periodStart,
          ),
          planning.reviewPreview(
            db,
            user.id,
            parsed.periodType,
            parsed.periodStart,
          ),
        ]);
        return Response.json({ reviews, preview });
      }
      if (resource === 'completed-tasks' && parts.length === 1) {
        const start = planning.parse(dateSchema, url.searchParams.get('start')),
          end = planning.parse(dateSchema, url.searchParams.get('end'));
        if (start > end) throw new ApiError(400, 'Invalid completion window.');
        const tasks = await db
          .prepare(
            "SELECT id,title,completed_at AS completedAt FROM tasks WHERE user_id = ? AND completed_at IS NOT NULL AND date(completed_at, '+5 hours', '+30 minutes') BETWEEN ? AND ? ORDER BY completed_at",
          )
          .bind(user.id, start, end)
          .all();
        return Response.json({ tasks: tasks.results });
      }
    }
    const body =
      method === 'POST' || method === 'PATCH' ? await readJson(request) : {};
    if (resource === 'items' && method === 'POST' && parts.length === 1)
      return Response.json(
        { item: await planning.createPlan(db, user.id, body) },
        { status: 201 },
      );
    if (resource === 'items' && id && method === 'PATCH' && parts.length === 2)
      return Response.json({
        item: await planning.patchPlan(db, user.id, id, body),
      });
    if (resource === 'items' && id && method === 'POST' && action === 'move')
      return Response.json({
        items: await planning.movePlan(db, user.id, id, body),
      });
    if (resource === 'items' && id && method === 'POST' && action === 'resolve')
      return Response.json({
        item: await planning.resolvePlan(db, user.id, id, body),
      });
    if (
      resource === 'accomplishments' &&
      method === 'POST' &&
      parts.length === 1
    )
      return Response.json(
        { item: await planning.addAccomplishment(db, user.id, body) },
        { status: 201 },
      );
    if (resource === 'months' && id && method === 'PATCH' && parts.length === 2)
      return Response.json({
        focus: await planning.saveFocus(
          db,
          user.id,
          planning.parse(monthSchema, id),
          body,
        ),
      });
    if (resource === 'reviews' && method === 'POST' && parts.length === 1)
      return Response.json(
        { review: await planning.saveReview(db, user.id, body) },
        { status: 201 },
      );
    if (resource === 'curiosity' && method === 'POST' && parts.length === 1)
      return Response.json(
        { item: await planning.createCuriosity(db, user.id, body) },
        { status: 201 },
      );
    if (
      resource === 'curiosity' &&
      id &&
      method === 'PATCH' &&
      parts.length === 2
    )
      return Response.json({
        item: await planning.patchCuriosity(db, user.id, id, body),
      });
    if (
      resource === 'curiosity' &&
      id &&
      action === 'explore' &&
      method === 'POST'
    )
      return Response.json(
        { item: await planning.exploreCuriosity(db, user.id, id, body) },
        { status: 201 },
      );
    throw new ApiError(404, 'Planning route not found.');
  });
}
export const GET = handler;
export const POST = handler;
export const PATCH = handler;
