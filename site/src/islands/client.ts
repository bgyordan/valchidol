import { createElement, type ComponentType } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { islands } from 'virtual:islands';

// сървърно действие (за useActionState): изпраща формата и връща отговора му; при пренасочване отива там
function serverAction(id: string) {
  return async (prev: unknown, fd: FormData) => {
    const r = await fetch('/admin/act?a=' + encodeURIComponent(id), {
      method: 'POST', body: fd, headers: { 'x-act-json': '1', 'x-act-prev': encodeURIComponent(JSON.stringify(prev ?? null)) },
    });
    const d = await r.json().catch(() => ({ error: 'Грешка при връзката със сървъра' }));
    if (d && d.redirect) { window.location.href = d.redirect; return prev; }
    if (d && d.reload) { window.location.reload(); return prev; }
    return d?.result ?? (d?.error ? { error: d.error } : undefined);
  };
}

// готово HTML съдържание от сглобяването → същият <astro-slot>, вмъкнат както е
function revive(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(revive);
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (typeof o.__action === 'string') return serverAction(o.__action);
    if (typeof o.__slot === 'string') return createElement('astro-slot', { style: { display: 'contents' }, dangerouslySetInnerHTML: { __html: o.__slot } });
    return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, revive(x)]));
  }
  return v;
}

// Съживява всеки <astro-isl data-c="…" data-p="…"> със своя компонент (кодът му се зарежда само ако го има на страницата).
function boot() {
  const els = Array.from(document.querySelectorAll<HTMLElement>('astro-isl[data-c]'));
  for (const el of els) {
    const load = (islands as Record<string, () => Promise<{ default: ComponentType<any> }>>)[el.dataset.c!];
    if (!load) continue;
    let props: Record<string, unknown> = {};
    try { props = revive(JSON.parse(el.dataset.p || '{}')) as Record<string, unknown>; } catch {}
    load().then((m) => {
      try { hydrateRoot(el, createElement(m.default, props)); }
      catch (e) { console.error('[island]', el.dataset.c, e); }
    });
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
