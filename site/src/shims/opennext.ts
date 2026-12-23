import { state } from './state';
// Връзките на Cloudflare (DB, FILES, AI…) — задават се от обработчика на заявката (src/lib/runtime.ts).
export async function getCloudflareContext(_?: unknown) {
  return { env: (state.env ?? {}) as any };
}
