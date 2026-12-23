// Състоянието на текущото сглобяване/заявка: адрес, език, връзките към Cloudflare, бисквитките и
// задачите, които трябва да завършат преди отговора (waitUntil).
// При сглобяване страниците вървят една по една → един общ обект. В Worker-а заявките може да вървят
// едновременно → всяка има свое състояние в AsyncLocalStorage (lib/runtime.ts слага __siteALS).
type Cookies = { get(n: string): { value: string } | undefined; set(n: string, v: string, o?: any): void; delete(n: string, o?: any): void };
export type State = { path: string; lang: 'bg' | 'en'; env: Record<string, any> | null; cookies: Cookies | null; search: URLSearchParams; pending: Promise<unknown>[]; buildDb?: unknown };
const g = globalThis as unknown as { __siteState?: State; __siteALS?: { getStore(): State | undefined } };
const base: State = (g.__siteState ??= { path: '/', lang: 'bg', env: null, cookies: null, search: new URLSearchParams(), pending: [] });
const cur = () => g.__siteALS?.getStore() ?? base;
export const state: State = new Proxy({} as State, {
  get: (_t, k) => (cur() as any)[k],
  set: (_t, k, v) => { (cur() as any)[k] = v; return true; },
});
