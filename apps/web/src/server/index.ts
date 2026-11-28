import { Hono } from 'hono';
import { authRoutes } from './routes/auth';
import { meRoutes } from './routes/me';
import { taskRoutes } from './routes/tasks';
import { projectRoutes } from './routes/projects';
import { weekRoutes } from './routes/weeks';
import { noteRoutes } from './routes/notes';
import { attachmentRoutes } from './routes/attachments';
import { syncRoutes } from './routes/sync';
import { healthRoutes } from './routes/health';
import { realtimeRoutes } from './realtime';

// The API formerly served by src/app route.ts handlers now runs as a Hono app
// in the same Worker (plans/06 §5). Handlers reuse the _lib helpers verbatim,
// so response shapes and status semantics stay byte-compatible for the
// local-first client and the mobile apps.
const app = new Hono<{ Bindings: Cloudflare.Env }>()
  .basePath('/api')
  .route('/auth', authRoutes)
  .route('/me', meRoutes)
  .route('/tasks', taskRoutes)
  .route('/projects', projectRoutes)
  .route('/weeks', weekRoutes)
  .route('/notes', noteRoutes)
  .route('/attachments', attachmentRoutes)
  .route('/sync', syncRoutes)
  .route('/health', healthRoutes)
  .route('/realtime', realtimeRoutes);

// wrangler assets serves every non-/api request with the SPA fallback, so the
// Worker is only invoked for /api/* (run_worker_first) and delegates the rest.
export default {
  fetch: (request, env, ctx) => {
    const { pathname } = new URL(request.url);
    if (pathname === '/api' || pathname.startsWith('/api/'))
      return app.fetch(request, env, ctx);
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Cloudflare.Env>;

// Durable Object classes must be exported from the Worker entry to be runnable
// (plans/07 §3).
export { WorkspaceRoom } from './workspace-room';
