import type { Hono } from 'hono';
import type { Bindings } from './auth';

export function imageMime(bytes: Uint8Array) {
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
  if ([137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)) return 'image/png';
  if (new TextDecoder().decode(bytes.slice(0,4)) === 'RIFF' && new TextDecoder().decode(bytes.slice(8,12)) === 'WEBP') return 'image/webp';
  return null;
}
export async function purgeOrphanImages(env: Bindings) {
  const { results } = await env.DB.prepare('SELECT id FROM task_images WHERE task_id NOT IN (SELECT id FROM tasks) LIMIT 100').all<{id:string}>();
  if (!results.length) return;
  await env.IMAGES.delete(results.map(i=>i.id));
  await env.DB.batch(results.map(i=>env.DB.prepare('DELETE FROM task_images WHERE id=?').bind(i.id)));
}
export function registerImages(api: Hono<{Bindings:Bindings}>) {
  // All routes are under /tasks*, inheriting the owner-session middleware.
  api.get('/tasks/:id/images', async c => {
    const { results } = await c.env.DB.prepare('SELECT id, name, mime, size FROM task_images WHERE task_id=? ORDER BY created_at, id').bind(c.req.param('id')).all();
    return c.json({ images: results });
  });
  api.post('/tasks/:id/images', async c => {
    const taskId = c.req.param('id');
    if (!await c.env.DB.prepare('SELECT id FROM tasks WHERE id=?').bind(taskId).first()) return c.json({ error:'Task is still saving. Try uploading again.' },409);
    const suppliedId = c.req.query('id');
    if (suppliedId && !/^[a-zA-Z0-9-]{1,80}$/.test(suppliedId)) return c.json({error:'Invalid image ID.'},400);
    if (suppliedId) {
      const existing = await c.env.DB.prepare('SELECT id, task_id AS taskId, name, mime, size FROM task_images WHERE id=?').bind(suppliedId).first<{id:string;taskId:string}>();
      if (existing) return existing.taskId === taskId ? c.json({image:existing}) : c.json({error:'Image ID already exists.'},409);
    }
    const count = await c.env.DB.prepare('SELECT COUNT(*) AS total FROM task_images WHERE task_id=?').bind(taskId).first<{total:number}>();
    if ((count?.total ?? 0) >= 12) return c.json({error:'Keep up to 12 images per task.'},400);
    const bytes = await c.req.arrayBuffer();
    if (!bytes.byteLength || bytes.byteLength > 5*1024*1024) return c.json({error:'Images must be under 5 MB.'},413);
    const mime = imageMime(new Uint8Array(bytes));
    if (!mime || mime !== c.req.header('content-type')) return c.json({error:'Choose a JPEG, PNG, or WebP image.'},415);
    const id = suppliedId || crypto.randomUUID();
    const name = (c.req.query('name') || 'Image').slice(0,160);
    await purgeOrphanImages(c.env);
    await c.env.IMAGES.put(id, bytes, {httpMetadata:{contentType:mime}});
    try {
      await c.env.DB.prepare('INSERT INTO task_images (id,task_id,name,mime,size,created_at) VALUES (?,?,?,?,?,?)').bind(id,taskId,name,mime,bytes.byteLength,new Date().toISOString()).run();
    } catch(error) { await c.env.IMAGES.delete(id); throw error; }
    // Resolve a task deleted while the upload was in flight.
    if (!await c.env.DB.prepare('SELECT id FROM tasks WHERE id=?').bind(taskId).first()) {
      await purgeOrphanImages(c.env);
      return c.json({error:'This task was deleted.'},409);
    }
    return c.json({image:{id,name,mime,size:bytes.byteLength}},201);
  });
  api.get('/tasks/:id/images/:imageId', async c => {
    const image = await c.env.DB.prepare('SELECT i.id FROM task_images i JOIN tasks t ON t.id=i.task_id WHERE i.id=? AND i.task_id=?').bind(c.req.param('imageId'),c.req.param('id')).first<{id:string}>();
    if (!image) return c.notFound();
    const object = await c.env.IMAGES.get(image.id);
    if (!object) return c.notFound();
    const headers = new Headers({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});
    object.writeHttpMetadata(headers);
    return new Response(object.body,{headers});
  });
  api.delete('/tasks/:id/images/:imageId', async c => {
    const image = await c.env.DB.prepare('SELECT id FROM task_images WHERE id=? AND task_id=?').bind(c.req.param('imageId'),c.req.param('id')).first<{id:string}>();
    if (image) {
      await c.env.IMAGES.delete(image.id);
      await c.env.DB.prepare('DELETE FROM task_images WHERE id=?').bind(image.id).run();
    }
    return c.json({deleted:c.req.param('imageId')});
  });
}
