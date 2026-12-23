import { state } from './state';

// Адресът на страницата: при сглобяване — този, който се сглобява; в браузъра — текущият.
export function usePathname(): string {
  if (typeof window !== 'undefined') return window.location.pathname.replace(/\.html$/, '').replace(/(.)\/+$/, '$1') || '/';
  return state.path;
}
export function useSearchParams(): URLSearchParams {
  return new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
}
export class NotFound extends Error { constructor() { super('NEXT_NOT_FOUND'); } }
export function notFound(): never { throw new NotFound(); }
export function redirect(to: string): never { throw Object.assign(new Error('REDIRECT'), { to }); }
export function useRouter() {
  return { push: (u: string) => { window.location.href = u; }, replace: (u: string) => { window.location.replace(u); }, refresh: () => window.location.reload(), back: () => history.back() };
}
