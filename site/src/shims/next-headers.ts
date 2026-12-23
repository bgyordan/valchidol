import { state } from './state';
export async function headers() {
  return new Headers(state.lang === 'en' ? { 'x-lang': 'en' } : {});
}
// бисквитките на заявката (Astro.cookies), подадени от lib/runtime.ts
export async function cookies() {
  const c = state.cookies;
  return {
    get: (n: string) => c?.get(n),
    set: (n: string, v: string, o?: any) => c?.set(n, v, o),
    delete: (n: string) => c?.delete(n, { path: '/' }),
  };
}
