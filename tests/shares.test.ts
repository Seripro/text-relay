import { describe, expect, it } from 'vitest';
import { env } from 'cloudflare:workers';
import { app } from '../src/server';
import { createShare, retrieveShare } from '../src/server/shares';
import { createdSchema, receivedSchema } from '../src/shared/schemas';
import { hashToken } from '../src/server/crypto';
async function request(path: string, body: unknown) {
  return app.request(
    `https://textrelay.test/api/shares${path}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.1' },
      body: JSON.stringify(body),
    },
    env,
  );
}
async function create(content = '日本語\n  空白\t\n末尾  ') {
  const response = await request('', { content });
  expect(response.status).toBe(201);
  const json = (await response.json()) as { data: unknown };
  return createdSchema.parse(json.data);
}
describe('shares API', () => {
  it('registers and preserves Japanese, newlines, tabs and spaces via code and token', async () => {
    const text = '  日本語\r\n\n\t<script>alert(1)</script>  ';
    const share = await create(text);
    expect(share.code).toMatch(/^\d{6}$/);
    expect(Date.parse(share.expiresAt) - Date.parse(share.serverTime)).toBeGreaterThan(598000);
    const token = share.receiveUrl.split('/').at(-1)!;
    expect(token).toMatch(/^[\w-]{43}$/);
    for (const body of [{ code: share.code }, { token }]) {
      const response = await request('/retrieve', body);
      expect(response.status).toBe(200);
      expect(response.headers.get('Cache-Control')).toBe('no-store');
      expect(
        receivedSchema.parse(((await response.json()) as { data: unknown }).data).content,
      ).toBe(text);
    }
    const row = await env.DB.prepare('SELECT token_hash FROM shares').first<{
      token_hash: string;
    }>();
    expect(row?.token_hash).toBe(await hashToken(token));
  });
  it.each([
    { code: '12345' },
    { code: 123456 },
    { code: '１２３４５６' },
    { code: 'abcdef' },
    {},
    { code: '123456', token: 'a'.repeat(43) },
    { token: 'short' },
  ])('rejects invalid identifier %j', async (body) => {
    const response = await request('/retrieve', body);
    expect(response.status).toBe(400);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });
  it('returns the same 404 for absent and expired shares', async () => {
    expect((await request('/retrieve', { code: '999999' })).status).toBe(404);
    const share = await createShare(env.DB, 'expired', () => '000001', 1);
    expect((await request('/retrieve', { code: share.code })).status).toBe(404);
  });
  it('supports leading zeros and retries collisions', async () => {
    await createShare(env.DB, 'first', () => '000001');
    let attempt = 0;
    const share = await createShare(env.DB, 'second', () =>
      ++attempt === 1 ? '000001' : '000002',
    );
    expect(share.code).toBe('000002');
    expect(attempt).toBe(2);
    await expect(createShare(env.DB, 'third', () => '000001')).rejects.toMatchObject({
      status: 503,
    });
  });
  it('rejects retrieval exactly at expiry, permits immediately before', async () => {
    const share = await createShare(env.DB, 'boundary', () => '123456', 1000);
    expect((await retrieveShare(env.DB, { code: share.code }, 1599)).content).toBe('boundary');
    await expect(retrieveShare(env.DB, { code: share.code }, 1600)).rejects.toMatchObject({
      status: 404,
    });
  });
  it('keeps shares available for repeated retrieval until expiry', async () => {
    const share = await create('repeatable');
    for (let i = 0; i < 3; i++) {
      const response = await request('/retrieve', { code: share.code });
      expect(response.status).toBe(200);
      expect(
        receivedSchema.parse(((await response.json()) as { data: unknown }).data).content,
      ).toBe('repeatable');
    }
    expect(
      await env.DB.prepare('SELECT id FROM shares WHERE code = ?').bind(share.code).first(),
    ).not.toBeNull();
  });
  it('allows concurrent receivers across code and token without consuming the share', async () => {
    const share = await create('available to all');
    const token = share.receiveUrl.split('/').at(-1)!;
    const responses = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        request('/retrieve', i % 2 ? { token } : { code: share.code }),
      ),
    );
    expect(responses.every((r) => r.status === 200)).toBe(true);
    for (const response of responses) {
      expect(
        receivedSchema.parse(((await response.json()) as { data: unknown }).data).content,
      ).toBe('available to all');
    }
    expect((await request('/retrieve', { code: share.code })).status).toBe(200);
  });
  it('does not expose or accept a deletion option', async () => {
    const response = await request('', { content: 'fixed lifetime' });
    expect(response.status).toBe(201);
    const json = (await response.json()) as { data: Record<string, unknown> };
    expect(json.data).not.toHaveProperty('oneTime');
    expect((await request('', { content: 'x', oneTime: true })).status).toBe(400);
  });
  it.each(['', '  \n\t'])('rejects empty text', async (content) =>
    expect((await request('', { content })).status).toBe(400),
  );
  it('enforces UTF-8 bytes at the boundary', async () => {
    await create('あ'.repeat(33333) + 'a');
    expect((await request('', { content: 'あ'.repeat(33333) + 'ab' })).status).toBe(413);
    expect((await request('', { content: 'a'.repeat(100001) })).status).toBe(413);
  });
  it('accepts JSON escaped content at the content-size limit', async () => {
    await create('\u0000'.repeat(99999) + 'x');
  });
  it('rejects oversized request bodies, malformed JSON and media types', async () => {
    expect((await request('', { content: 'x'.repeat(650001) })).status).toBe(413);
    const malformed = await app.request(
      'https://textrelay.test/api/shares',
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' },
      env,
    );
    expect(malformed.status).toBe(400);
    const wrongType = await app.request(
      'https://textrelay.test/api/shares',
      { method: 'POST', body: 'hello' },
      env,
    );
    expect(wrongType.status).toBe(415);
  });
  it('rate limits API traffic and includes retry information', async () => {
    for (let i = 0; i < 10; i++) expect((await request('', { content: 'x' })).status).toBe(201);
    const response = await request('', { content: 'x' });
    expect(response.status).toBe(429);
    expect(Number(response.headers.get('Retry-After'))).toBeGreaterThan(0);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });
});
