import { createElement as h, type ComponentType } from 'react';
import { prerender } from 'react-dom/static';
import Shell from './app/Shell';
import AdminLayout from './app/admin/layout';
import { getNav, getMenuCaps } from './lib/menu';
import { NotFound } from './shims/next-navigation';

// Админ панелът се рисува при заявка (не се сглобява предварително): същите страници като в Next.js.
const pages = import.meta.glob('./app/admin/**/page.tsx') as Record<string, () => Promise<{ default: ComponentType<any> }>>;

// адрес → файл на страницата и параметрите ([id], [...slug])
const routes = Object.keys(pages).map((file) => {
  const segs = file.replace('./app/admin', '').replace(/\/page\.tsx$/, '').split('/').filter(Boolean);
  return { file, segs };
}).sort((a, b) => b.segs.filter((s) => !s.startsWith('[')).length - a.segs.filter((s) => !s.startsWith('[')).length);

function match(path: string[]) {
  for (const r of routes) {
    const params: Record<string, string | string[]> = {};
    let ok = true;
    let i = 0;
    for (; i < r.segs.length; i++) {
      const s = r.segs[i];
      if (s.startsWith('[...')) { params[s.slice(4, -1)] = path.slice(i); if (!path.slice(i).length) ok = false; i = path.length; break; }
      if (path[i] === undefined) { ok = false; break; }
      if (s.startsWith('[')) params[s.slice(1, -1)] = path[i];
      else if (s !== path[i]) { ok = false; break; }
    }
    if (ok && i === path.length) return { file: r.file, params };
  }
  return null;
}

export async function renderAdmin(url: URL): Promise<{ status: number; body: string; caps: { top: boolean; sub: boolean } }> {
  const path = url.pathname.replace(/^\/admin\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const m = match(path);
  const [nav, caps] = await Promise.all([getNav(), getMenuCaps()]);
  let status = 200;
  let page: any;
  if (!m) { status = 404; page = h('p', null, 'Няма такава страница в админа.'); }
  else {
    const Page = (await pages[m.file]()).default;
    page = h(Page, { params: Promise.resolve(m.params), searchParams: Promise.resolve(Object.fromEntries(url.searchParams)) });
  }
  const tree = h(Shell, { lang: 'bg', nav, path: url.pathname }, h(AdminLayout, null, page));
  try {
    const { prelude } = await prerender(tree);
    return { status, body: await new Response(prelude).text(), caps };
  } catch (e) {
    if (e instanceof NotFound) return { status: 404, body: '<p>Не е намерено.</p>', caps };
    throw e;
  }
}
