import { createMiddleware } from 'hono/factory';
import { ipKey } from '../crypto';
import { ApiError } from '../errors';
import type { Bindings } from '../types';
export async function checkRateLimit(
  db: D1Database,
  key: string,
  limit: number,
  now = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  const window = Math.floor(now / 60) * 60;
  const result = await db
    .prepare(
      `INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1)
    ON CONFLICT(key) DO UPDATE SET
      count = CASE WHEN rate_limits.window_start = excluded.window_start THEN rate_limits.count + 1 ELSE 1 END,
      window_start = excluded.window_start
    WHERE rate_limits.window_start != excluded.window_start OR rate_limits.count < ?
    RETURNING count`,
    )
    .bind(key, window, limit)
    .first<{ count: number }>();
  return result !== null;
}
export const rateLimit = createMiddleware<{ Bindings: Bindings }>(async (c, next) => {
  if (!c.env.RATE_LIMIT_SECRET)
    throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'サービスの準備ができていません。');
  const kind = c.req.path === '/api/shares' ? 'create' : 'retrieve';
  const ip = c.req.header('CF-Connecting-IP') ?? 'local';
  const key = `${kind}:${await ipKey(c.env.RATE_LIMIT_SECRET, ip)}`;
  if (!(await checkRateLimit(c.env.DB, key, kind === 'create' ? 10 : 20))) {
    c.header('Retry-After', String(60 - (Math.floor(Date.now() / 1000) % 60)));
    throw new ApiError(429, 'RATE_LIMITED', '操作が多すぎます。少し待って再度お試しください。');
  }
  await next();
});
