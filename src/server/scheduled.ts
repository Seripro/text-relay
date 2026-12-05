export async function cleanup(db: D1Database, now = Math.floor(Date.now() / 1000)) {
  await db.batch([
    db.prepare('DELETE FROM shares WHERE expires_at <= ?').bind(now),
    db.prepare('DELETE FROM rate_limits WHERE window_start < ?').bind(now - 120),
  ]);
}
