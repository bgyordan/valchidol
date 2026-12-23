// Списъците с адреси за сглобяване (getStaticPaths) — от копието на базата.
import { buildDb } from './shims/sqlite-d1';
import { NAV } from './app/components/nav';

// адреси с отделна страница в src/pages (не се сглобяват от [...slug])
const OWN = new Set(['kontakti', 'novini', 'galeriya', 'sabitiya', 'dostapnost', 'obshti-usloviya', 'politika-za-biskvitki', 'signali', 'materialna-baza', 'en', 'api', 'files', 'admin']);

export async function pagePaths() {
  const db = await buildDb();
  const { results } = await db.prepare('SELECT slug FROM site_pages').all();
  const slugs = new Set<string>([...NAV.map((g) => g.href.slice(1)), ...results.map((r: any) => String(r.slug))]);
  return [...slugs]
    .filter((s) => s && !s.startsWith('http') && !OWN.has(s.split('/')[0]))
    .map((s) => ({ params: { slug: s } }));
}

export async function enPaths() {
  const db = await buildDb();
  const { results } = await db.prepare("SELECT slug FROM site_pages WHERE title_en IS NOT NULL AND title_en <> ''").all();
  return results.filter((r: any) => r.slug !== 'contacts').map((r: any) => ({ params: { slug: String(r.slug) } }));
}

export async function newsPaths() {
  const db = await buildDb();
  const { results } = await db.prepare("SELECT id FROM site_news WHERE status = 'published' AND published_at <= ?").bind(new Date().toISOString()).all();
  return results.map((r: any) => ({ params: { slug: String(r.id) } }));
}
