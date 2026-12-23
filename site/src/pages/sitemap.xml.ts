// Карта на сайта за търсачките: /sitemap.xml — сглобява се заедно със страниците (след всяка промяна в админа).
import { buildDb } from '../shims/sqlite-d1';
import { state } from '../shims/state';
import { getNews } from '../lib/data';
import { NAV } from '../app/components/nav';

const SITE = 'https://souvalchidol.com';
const full = (p: string) => `${SITE}${p === '/' ? '' : p}`;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export async function GET() {
  const db = await buildDb();
  (state as any).buildDb = db;
  state.env = null;
  const news = await getNews();
  const pages = (await db.prepare('SELECT slug, updated_at FROM site_pages').all()).results as { slug: string; updated_at: string }[];
  const latest = news[0]?.published_at ? new Date(news[0].published_at).toISOString() : undefined;
  const out: { url: string; lastmod?: string; freq: string; pr: number }[] = [];
  const seen = new Set<string>();
  for (const p of ['/', '/novini', '/sabitiya', '/galeriya', '/kontakti', ...NAV.map((g) => g.href), '/dostapnost', '/politika-za-biskvitki', '/obshti-usloviya']) {
    if (seen.has(p)) continue;
    seen.add(p);
    out.push({ url: full(p), freq: p === '/' || p === '/novini' ? 'weekly' : 'monthly', pr: p === '/' ? 1 : 0.7, lastmod: latest && (p === '/' || p === '/novini') ? latest : undefined });
  }
  for (const p of pages) {
    if (seen.has('/' + p.slug)) continue;
    const d = new Date(p.updated_at);
    out.push({ url: full('/' + p.slug), lastmod: isNaN(d.getTime()) ? undefined : d.toISOString(), freq: 'monthly', pr: 0.6 });
  }
  for (const n of news) out.push({ url: `${SITE}/novini/${n.slug}`, lastmod: n.published_at ? new Date(n.published_at).toISOString() : undefined, freq: 'yearly', pr: 0.5 });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    out.map((u) => `<url><loc>${esc(encodeURI(u.url))}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<changefreq>${u.freq}</changefreq><priority>${u.pr}</priority></url>`).join('\n') + '\n</urlset>\n';
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
}
