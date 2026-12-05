import { z } from 'zod';
export async function post<T>(path: string, body: unknown, schema: z.ZodType<T>): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
  } catch {
    throw new Error('通信に失敗しました。一度限りの共有は受信済みになった可能性があります。');
  }
  const json: unknown = await response.json();
  if (!response.ok) {
    const error = z.object({ error: z.object({ message: z.string() }) }).safeParse(json);
    throw new Error(error.success ? error.data.error.message : '処理に失敗しました。');
  }
  return z.object({ data: schema }).parse(json).data;
}
