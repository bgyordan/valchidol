// Базата при сглобяване: копие на D1 в паметта (node:sqlite), заредено от data/*.json (scripts/fetch-data.mjs).
// Дава същите методи като D1 (prepare → bind → all/first/run), за да работят заявките от lib/ без промяна.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

let cached: any = null;

export async function buildDb() {
  if (cached) return cached;
  const { DatabaseSync } = await import('node:sqlite');
  const dir = join(process.cwd(), 'data');
  if (!existsSync(join(dir, 'schema.json'))) throw new Error('Липсва data/schema.json — пусни scripts/fetch-data.mjs');
  const db = new DatabaseSync(':memory:');
  const schema: { name: string; sql: string }[] = JSON.parse(readFileSync(join(dir, 'schema.json'), 'utf8'));
  for (const t of schema) {
    db.exec(t.sql);
    const rows: Record<string, unknown>[] = JSON.parse(readFileSync(join(dir, `${t.name}.json`), 'utf8'));
    if (!rows.length) continue;
    const cols = Object.keys(rows[0]);
    const ins = db.prepare(`INSERT INTO "${t.name}" (${cols.map((c) => `"${c}"`).join(',')}) VALUES (${cols.map(() => '?').join(',')})`);
    db.exec('BEGIN');
    for (const r of rows) ins.run(...cols.map((c) => r[c] as any));
    db.exec('COMMIT');
  }
  const norm = (v: unknown) => (typeof v === 'boolean' ? (v ? 1 : 0) : v === undefined ? null : v);
  const wrap = (sql: string, params: unknown[] = []) => ({
    bind: (...p: unknown[]) => wrap(sql, p),
    async all<T>() { return { results: db.prepare(sql).all(...(params.map(norm) as any[])) as T[], success: true }; },
    async first<T>(col?: string) {
      const r = db.prepare(sql).get(...(params.map(norm) as any[])) as any;
      return (r ? (col ? r[col] : r) : null) as T;
    },
    async run() { const r = db.prepare(sql).run(...(params.map(norm) as any[])); return { success: true, meta: { changes: r.changes } }; },
    async raw() { return db.prepare(sql).all(...(params.map(norm) as any[])).map((r: any) => Object.values(r)); },
  });
  cached = { prepare: (sql: string) => wrap(sql), batch: async (s: any[]) => Promise.all(s.map((x) => x.run())) };
  return cached;
}
