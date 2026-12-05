import { beforeEach } from 'vitest';
import { env } from 'cloudflare:workers';
import shares from '../migrations/0001_create_shares.sql?raw';
import limits from '../migrations/0002_create_rate_limits.sql?raw';
beforeEach(async () => {
  await env.DB.exec('DROP TABLE IF EXISTS shares; DROP TABLE IF EXISTS rate_limits;');
  for (const sql of [shares, limits]) {
    // Migrations contain only simple table/index statements.
    await env.DB.batch(
      sql
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => env.DB.prepare(s)),
    );
  }
});
