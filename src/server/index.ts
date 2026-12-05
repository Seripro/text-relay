import { Hono } from 'hono';
import { ApiError } from './errors';
import { rateLimit } from './middleware/rate-limit';
import routes from './routes/shares';
import { cleanup } from './scheduled';
import type { Bindings } from './types';
export const app = new Hono<{ Bindings: Bindings }>();
app.use('*', async (c, next) => {
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'no-referrer');
  c.header(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  );
  if (c.req.path.startsWith('/api/')) c.header('Cache-Control', 'no-store');
  await next();
});
app.use('/api/*', rateLimit);
app.route('/api/shares', routes);
app.all('/api/*', (c) =>
  c.json({ error: { code: 'NOT_FOUND', message: 'APIが見つかりません。' } }, 404),
);
app.get('*', (c) => c.env.ASSETS.fetch(c.req.raw));
app.onError((error, c) => {
  // Never log raw errors: D1 errors may contain query values.
  if (error instanceof ApiError)
    return c.json({ error: { code: error.code, message: error.message } }, error.status);
  return c.json(
    {
      error: {
        code: 'INTERNAL_ERROR',
        message: '処理に失敗しました。時間をおいてお試しください。',
      },
    },
    500,
  );
});
export default {
  fetch: app.fetch,
  scheduled: (_event: ScheduledController, env: Bindings, ctx: ExecutionContext) => {
    ctx.waitUntil(cleanup(env.DB));
  },
} satisfies ExportedHandler<Bindings>;
