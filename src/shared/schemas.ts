import { z } from 'zod';
export const MAX_CONTENT_BYTES = 100_000;
export const contentBytes = (text: string) => new TextEncoder().encode(text).byteLength;
export const createShareSchema = z
  .object({
    content: z
      .string()
      .refine((v) => v.trim().length > 0, 'テキストを入力してください。')
      .refine((v) => contentBytes(v) <= MAX_CONTENT_BYTES, 'テキストは100KB以内にしてください。'),
    oneTime: z.boolean().default(false),
  })
  .strict();
export const retrieveSchema = z.union([
  z.object({ code: z.string().regex(/^[0-9]{6}$/) }).strict(),
  z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }).strict(),
]);
export const createdSchema = z.object({
  code: z.string(),
  receiveUrl: z.string(),
  expiresAt: z.string(),
  serverTime: z.string(),
  oneTime: z.boolean(),
});
export const receivedSchema = z.object({
  content: z.string(),
  expiresAt: z.string(),
  serverTime: z.string(),
  oneTime: z.boolean(),
});
export type CreatedShare = z.infer<typeof createdSchema>;
export type ReceivedShare = z.infer<typeof receivedSchema>;
