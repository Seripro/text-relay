import { generateCode, generateToken, hashToken } from './crypto';
import { ApiError } from './errors';
import type { ShareRow } from './types';
export async function createShare(
  db: D1Database,
  content: string,
  codeFactory = generateCode,
  now = Math.floor(Date.now() / 1000),
) {
  const token = generateToken();
  const tokenHash = await hashToken(token);
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = codeFactory();
    const result = await db
      .prepare(
        // Keep the legacy column fixed at 0 so existing production databases need no migration.
        `INSERT INTO shares (id, code, token_hash, content, created_at, expires_at, one_time)
      VALUES (?, ?, ?, ?, ?, ?, 0) ON CONFLICT(code) DO NOTHING RETURNING id`,
      )
      .bind(crypto.randomUUID(), code, tokenHash, content, now, now + 600)
      .first<{ id: string }>();
    if (result) return { code, token, expiresAt: new Date((now + 600) * 1000).toISOString() };
  }
  throw new ApiError(
    503,
    'CODE_UNAVAILABLE',
    '共有コードを発行できませんでした。少し待って再度お試しください。',
  );
}
export async function retrieveShare(
  db: D1Database,
  identifier: { code: string } | { token: string },
  now = Math.floor(Date.now() / 1000),
): Promise<ShareRow> {
  const column = 'code' in identifier ? 'code' : 'token_hash';
  const value = 'code' in identifier ? identifier.code : await hashToken(identifier.token);
  // Column comes exclusively from the fixed allowlist above. All user values are bound.
  const row = await db
    .prepare(`SELECT content, expires_at FROM shares WHERE ${column} = ? AND expires_at > ?`)
    .bind(value, now)
    .first<ShareRow>();
  if (!row) throw new ApiError(404, 'SHARE_UNAVAILABLE', 'コードが違うか、期限切れです。');
  return row;
}
