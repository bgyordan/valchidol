// Код, който работи при заявка в Cloudflare (/admin, /api/*, /files/*): дава връзките (DB, FILES, AI) и бисквитките на lib/.
// Всяка заявка има собствено състояние (AsyncLocalStorage), за да не се смесват бисквитките на едновременни заявки.
import { env } from 'cloudflare:workers';
import { AsyncLocalStorage } from 'node:async_hooks';
import type { State } from '../shims/state';

const als = ((globalThis as any).__siteALS ??= new AsyncLocalStorage<State>()) as AsyncLocalStorage<State>;

export function withEnv<T>(opts: { cookies?: any; url?: URL }, fn: () => Promise<T>): Promise<T> {
  const st: State = {
    path: opts.url?.pathname ?? '/', lang: 'bg', env: env as unknown as Record<string, any>,
    cookies: opts.cookies ?? null, search: opts.url?.searchParams ?? new URLSearchParams(), pending: [],
  };
  return als.run(st, async () => {
    try { return await fn(); }
    finally { await Promise.allSettled(st.pending.splice(0)); } // записите „на заден план“ завършват преди отговора
  });
}

export function cfEnv() { return env as unknown as Record<string, any>; }
