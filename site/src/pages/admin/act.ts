import type { APIRoute } from 'astro';
import { withEnv } from '../../lib/runtime';

// Изпълнява сървърно действие на админа: /admin/act?a=<файл>#<име> (виж islands/actions.ts).
// Обикновена форма → след действието пренасочва обратно (или там, където действието каже с redirect()).
// От остров (заглавка x-act-json) → връща JSON с резултата (за useActionState).
export const prerender = false;

const mods = import.meta.glob('../../app/admin/**/*actions.ts', { eager: true }) as Record<string, Record<string, unknown>>;
const fns = new Map<string, (...a: any[]) => Promise<unknown>>();
for (const [k, m] of Object.entries(mods)) {
  const file = k.replace(/^\.\.\/\.\.\/app\//, '').replace(/\.ts$/, '');
  for (const [n, f] of Object.entries(m)) if (typeof f === 'function') fns.set(`${file}#${n}`, f as any);
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export const POST: APIRoute = async ({ request, cookies, url }) => {
  const id = url.searchParams.get('a') ?? '';
  const fn = fns.get(id);
  const json = request.headers.get('x-act-json') === '1';
  if (!fn) return new Response('Няма такова действие', { status: 404 });
  // само от същия сайт (защита от чужди форми)
  const origin = request.headers.get('origin');
  if (origin && origin !== url.origin) return new Response('Забранено', { status: 403 });
  const back = (() => { const r = request.headers.get('referer'); try { return r && new URL(r).origin === url.origin ? r : '/admin'; } catch { return '/admin'; } })();

  return withEnv({ cookies, url }, async () => {
    const fd = await request.formData();
    fd.delete('_');
    try {
      let result: unknown;
      if (fn.length >= 2) {
        let prev: unknown = undefined;
        try { prev = JSON.parse(decodeURIComponent(request.headers.get('x-act-prev') || 'null')) ?? undefined; } catch { /* */ }
        result = await fn(prev, fd);
      } else {
        result = await fn(fd);
      }
      if (json) return Response.json({ result: result ?? null, reload: !result });
      return new Response(null, { status: 303, headers: { location: back } });
    } catch (e: any) {
      if (e?.message === 'REDIRECT' && e.to) {
        return json ? Response.json({ redirect: e.to }) : new Response(null, { status: 303, headers: { location: e.to } });
      }
      console.error('[admin]', id, e?.message);
      const msg = String(e?.message || 'Грешка');
      if (json) return Response.json({ error: msg });
      return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Грешка</title><body style="font-family:system-ui;max-width:40em;margin:3em auto;padding:0 1em"><h1>Не стана</h1><p>${esc(msg)}</p><p><a href="${esc(back)}">← Назад</a></p>`, { status: 400, headers: { 'content-type': 'text/html; charset=utf-8' } });
    }
  });
};
