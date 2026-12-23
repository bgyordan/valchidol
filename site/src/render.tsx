import type { ReactNode } from 'react';
import { prerender } from 'react-dom/static';
import { state } from './shims/state';
import { buildDb } from './shims/sqlite-d1';
import { NotFound } from './shims/next-navigation';
import Shell from './app/Shell';
import { getNav, getNavEn, getMenuCaps } from './lib/menu';
import { metadata as rootMeta } from './app/layout-meta';

const SITE = 'https://souvalchidol.com';

export type Head = { title: string; description: string; canonical?: string; languages?: Record<string, string>; ogTitle: string; ogDescription: string; ogImage?: string; ogType: string; robots?: string };

async function toHtml(node: ReactNode): Promise<string> {
  const { prelude } = await prerender(<>{node}</>);
  return await new Response(prelude).text();
}

const abs = (u?: string) => (u ? (u.startsWith('http') ? u : SITE + (u.startsWith('/') ? u : '/' + u)) : undefined);

function resolveHead(m: Record<string, any>): Head {
  const title = typeof m.title === 'string' ? m.title : m.title?.absolute ?? rootMeta.title.default;
  const description = m.description ?? rootMeta.description;
  const can = m.alternates?.canonical;
  const og = m.openGraph ?? {};
  const img = Array.isArray(og.images) ? og.images[0] : og.images;
  return {
    title,
    description,
    canonical: can ? abs(can) : undefined,
    languages: m.alternates?.languages ? Object.fromEntries(Object.entries(m.alternates.languages).map(([k, v]) => [k, abs(String(v))!])) : undefined,
    ogTitle: og.title ?? (m.title ? title : rootMeta.openGraph.title),
    ogDescription: og.description ?? (m.description ? description : rootMeta.openGraph.description),
    ogImage: abs(typeof img === 'string' ? img : img?.url),
    ogType: og.type ?? 'website',
    robots: m.robots ? 'noindex' : undefined,
  };
}

// Сглобява една страница: страницата от app/ (същият код като в Next.js) в общата рамка (меню, футър…).
export async function renderPage(mod: Record<string, any>, opts: { path: string; params?: Record<string, unknown>; lang?: 'bg' | 'en' }) {
  state.path = opts.path;
  state.lang = opts.lang ?? (opts.path === '/en' || opts.path.startsWith('/en/') ? 'en' : 'bg');
  state.env = null;
  (state as any).buildDb = await buildDb();
  const props = { params: Promise.resolve(opts.params ?? {}), searchParams: Promise.resolve({}) };
  let meta: Record<string, any> = mod.metadata ?? {};
  let node: ReactNode;
  let notFound = false;
  try {
    if (mod.generateMetadata) meta = { ...meta, ...(await mod.generateMetadata(props)) };
    node = await mod.default(props);
  } catch (e) {
    if (!(e instanceof NotFound)) throw e;
    notFound = true;
  }
  const lang = state.lang;
  const [nav, caps] = await Promise.all([lang === 'en' ? getNavEn() : getNav(), getMenuCaps()]);
  const body = await toHtml(<Shell lang={lang} nav={nav} path={opts.path}>{node}</Shell>);
  return { head: resolveHead(meta), body, lang, caps, notFound };
}
