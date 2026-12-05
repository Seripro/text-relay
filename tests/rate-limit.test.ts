import { expect, it } from 'vitest';
import { env } from 'cloudflare:workers';
import { checkRateLimit } from '../src/server/middleware/rate-limit';
import { ipKey } from '../src/server/crypto';
it('enforces a strict concurrent fixed-window limit and resets at the next window', async () => {
  const results = await Promise.all(
    Array.from({ length: 30 }, () => checkRateLimit(env.DB, 'retrieve:ip', 20, 120)),
  );
  expect(results.filter(Boolean)).toHaveLength(20);
  expect(await checkRateLimit(env.DB, 'retrieve:ip', 20, 179)).toBe(false);
  expect(await checkRateLimit(env.DB, 'retrieve:ip', 20, 180)).toBe(true);
  expect(await checkRateLimit(env.DB, 'create:ip', 10, 120)).toBe(true);
  expect(await checkRateLimit(env.DB, 'retrieve:other', 20, 120)).toBe(true);
});
it('keys IP addresses using a secret-dependent HMAC', async () => {
  const key = await ipKey('secret', '192.0.2.1');
  expect(key).toMatch(/^[a-f0-9]{64}$/);
  expect(key).not.toContain('192.0.2.1');
  expect(key).not.toBe(await ipKey('different', '192.0.2.1'));
});
