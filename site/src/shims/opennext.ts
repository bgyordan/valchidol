import { state } from './state';
// Връзките на Cloudflare (DB, FILES, AI…) — задават се от обработчика на заявката (src/lib/runtime.ts).
// Работи и със, и без await (в Next.js има две форми).
export function getCloudflareContext(_?: unknown) {
  return { env: (state.env ?? {}) as any, ctx: { waitUntil: (p: Promise<unknown>) => { state.pending.push(p); } } };
}
