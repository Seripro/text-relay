import { expect, it } from 'vitest';
import { env } from 'cloudflare:workers';
import { createShare } from '../src/server/shares';
import { cleanup } from '../src/server/scheduled';
import { checkRateLimit } from '../src/server/middleware/rate-limit';
it('removes expired shares and old counters, preserving valid data; is repeatable', async () => {
  await createShare(env.DB, 'expired', false, () => '000001', 1000);
  await createShare(env.DB, 'valid', false, () => '000002', 1001);
  await checkRateLimit(env.DB, 'old', 10, 120);
  await checkRateLimit(env.DB, 'recent', 10, 1560);
  await cleanup(env.DB, 1600);
  await cleanup(env.DB, 1600);
  expect(
    (await env.DB.prepare('SELECT code FROM shares').all<{ code: string }>()).results.map(
      (r) => r.code,
    ),
  ).toEqual(['000002']);
  expect(
    (await env.DB.prepare('SELECT key FROM rate_limits').all<{ key: string }>()).results.map(
      (r) => r.key,
    ),
  ).toEqual(['recent']);
});
