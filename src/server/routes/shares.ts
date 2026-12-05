import { Hono } from 'hono';
import {
  createShareSchema,
  retrieveSchema,
  contentBytes,
  MAX_CONTENT_BYTES,
} from '../../shared/schemas';
import { ApiError } from '../errors';
import { createShare, retrieveShare } from '../shares';
import type { Bindings } from '../types';
const routes = new Hono<{ Bindings: Bindings }>();
async function readJson(request: Request): Promise<unknown> {
  if (
    request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json'
  )
    throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'JSON形式で送信してください。');
  // Bound actual streamed bytes, including requests without Content-Length.
  const reader = request.body?.getReader();
  if (!reader) throw new ApiError(400, 'INVALID_INPUT', '入力内容を確認してください。');
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 650_000) {
      await reader.cancel();
      throw new ApiError(413, 'PAYLOAD_TOO_LARGE', '送信サイズが大きすぎます。');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) as unknown;
  } catch {
    throw new ApiError(400, 'INVALID_JSON', 'JSONの形式が正しくありません。');
  }
}
routes.post('/', async (c) => {
  const input = await readJson(c.req.raw);
  if (
    typeof input === 'object' &&
    input !== null &&
    'content' in input &&
    typeof input.content === 'string' &&
    contentBytes(input.content) > MAX_CONTENT_BYTES
  )
    throw new ApiError(413, 'PAYLOAD_TOO_LARGE', 'テキストは100KB以内にしてください。');
  const parsed = createShareSchema.safeParse(input);
  if (!parsed.success)
    throw new ApiError(400, 'INVALID_INPUT', 'テキストと共有設定を確認してください。');
  const share = await createShare(c.env.DB, parsed.data.content, parsed.data.oneTime);
  return c.json(
    {
      data: {
        code: share.code,
        receiveUrl: `${new URL(c.req.url).origin}/#/receive/${share.token}`,
        expiresAt: share.expiresAt,
        serverTime: new Date().toISOString(),
        oneTime: parsed.data.oneTime,
      },
    },
    201,
  );
});
routes.post('/retrieve', async (c) => {
  const parsed = retrieveSchema.safeParse(await readJson(c.req.raw));
  if (!parsed.success)
    throw new ApiError(400, 'INVALID_INPUT', '共有コードまたは受信用URLを確認してください。');
  const row = await retrieveShare(c.env.DB, parsed.data);
  return c.json({
    data: {
      content: row.content,
      expiresAt: new Date(row.expires_at * 1000).toISOString(),
      serverTime: new Date().toISOString(),
      oneTime: row.one_time === 1,
    },
  });
});
export default routes;
