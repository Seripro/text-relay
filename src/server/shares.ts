import { generateCode, generateToken, hashToken } from './crypto';
import { ApiError } from './errors';
import type { ShareRow } from './types';
export async function createShare(
  db: D1Database,
  content: string,
  oneTime: boolean,
  codeFactory = generateCode,
  now = Math.floor(Date.now() / 1000),
) {
  const token = generateToken();
  const tokenHash = await hashToken(token);
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = codeFactory();
    const result = await db
      .prepare(
        `INSERT INTO shares (id, code, token_hash, content, created_at, expires_at, one_time)
      VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(code) DO NOTHING RETURNING id`,
      )
      .bind(crypto.randomUUID(), code, tokenHash, content, now, now + 600, oneTime ? 1 : 0)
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
  const results = await db.batch<ShareRow>([
    db
      .prepare(
        `SELECT content, expires_at, one_time FROM shares WHERE ${column} = ? AND one_time = 0 AND expires_at > ?`,
      )
      .bind(value, now),
    db
      .prepare(
        `DELETE FROM shares WHERE ${column} = ? AND one_time = 1 AND expires_at > ? RETURNING content, expires_at, one_time`,
      )
      .bind(value, now),
  ]);
  const row = results[0].results[0] ?? results[1].results[0];
  if (!row)
    throw new ApiError(
      404,
      'SHARE_UNAVAILABLE',
      '共有が見つからないか、有効期限が切れています。受信済みの可能性もあります。',
    );
  return row;
}
