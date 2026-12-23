import { revalidatePath as nextRevalidate } from 'next/cache';
import { getCloudflareContext } from '@opennextjs/cloudflare';

// Новата (Astro) версия на сайта е от готови страници: след промяна в админа те трябва да се сглобят наново.
//  - записваме кога е последната промяна (site_settings._changed_at) — GitHub Actions проверява на 5 минути;
//  - ако има тайна GH_DISPATCH_TOKEN (GitHub, право Contents: write), сглобяването тръгва веднага.
// Ползва се вместо revalidatePath от next/cache в действията на админа.
let pending = false;

export function revalidatePath(path: string, type?: 'page' | 'layout') {
  nextRevalidate(path, type);
  if (pending) return; // едно отбелязване на действие стига
  pending = true;
  try {
    const { env, ctx } = getCloudflareContext();
    const e = env as unknown as { DB?: D1Database; GH_DISPATCH_TOKEN?: string };
    const job = (async () => {
      try {
        await e.DB?.prepare("INSERT INTO site_settings (key, value) VALUES ('_changed_at', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
          .bind(JSON.stringify(new Date().toISOString())).run();
        if (e.GH_DISPATCH_TOKEN) {
          await fetch('https://api.github.com/repos/bgyordan/valchidol/dispatches', {
            method: 'POST',
            headers: { authorization: `Bearer ${e.GH_DISPATCH_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'souvalchidol-admin', 'content-type': 'application/json' },
            body: JSON.stringify({ event_type: 'rebuild' }),
          });
        }
      } catch (err) {
        console.error('[publish]', (err as Error).message);
      } finally {
        pending = false;
      }
    })();
    ctx.waitUntil(job);
  } catch {
    pending = false; // без Cloudflare (локално)
  }
}
