import { state } from './state';
export async function headers() {
  return new Headers(state.lang === 'en' ? { 'x-lang': 'en' } : {});
}
export async function cookies() {
  return { get: (_: string) => undefined, set: () => {}, delete: () => {} };
}
