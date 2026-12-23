// Сваля публичните таблици от D1 (Cloudflare) в data/*.json — от тях се сглобяват страниците при билд.
// Пуска се в GitHub Actions (нужни са CLOUDFLARE_API_TOKEN и CLOUDFLARE_ACCOUNT_ID). Чете само; нищо не променя.
// Таблиците с лични данни (админи, сесии, абонати, броячи на чата) НЕ се свалят.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const DB = 'souvalchidol';
const TABLES = {
  site_pages: 'SELECT * FROM site_pages',
  site_news: "SELECT * FROM site_news WHERE status = 'published'",
  site_events: 'SELECT * FROM site_events',
  gallery_albums: 'SELECT * FROM gallery_albums',
  gallery_photos: 'SELECT * FROM gallery_photos',
  site_settings: 'SELECT * FROM site_settings',
  site_documents: 'SELECT * FROM site_documents',
  team_members: 'SELECT * FROM team_members',
  site_jobs: 'SELECT * FROM site_jobs',
};

function q(sql) {
  const out = execFileSync('npx', ['wrangler', 'd1', 'execute', DB, '-c', 'wrangler.data.jsonc', '--remote', '--json', '--command', sql], {
    encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, stdio: ['ignore', 'pipe', 'inherit'],
  });
  return JSON.parse(out)[0].results;
}

mkdirSync('data', { recursive: true });
const schema = q("SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name IN (" + Object.keys(TABLES).map((t) => `'${t}'`).join(',') + ')');
writeFileSync('data/schema.json', JSON.stringify(schema));
for (const [t, sql] of Object.entries(TABLES)) {
  const rows = q(sql);
  writeFileSync(`data/${t}.json`, JSON.stringify(rows));
  console.log(`${t}: ${rows.length}`);
}
