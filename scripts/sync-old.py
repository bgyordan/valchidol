#!/usr/bin/env python3
"""Допълва новия сайт с документи и текст, добавени на стария Google сайт след пренасянето.

Описанието е в seed/sync/<дата>.json:
  replace — целия комплект документи на страница за една учебна година (напр. СФО 2026/2027)
            се прави наново от живата стара страница (групи = редове с „клас“/„Графици“)
  docs    — отделни нови документи (страница, група, година, име, адрес)
  fill    — документи „без файл“ в базата, които вече имат файл на старата страница (по име)
  text    — нов текст от старата страница, вмъкнат в текста на страницата преди даден ред
Файловете се свалят и качват в R2 (dokumenti/stari/<sha1 на адреса>), после се пише out/sync.sql.

  python3 -I scripts/sync-old.py seed/sync/<дата>.json out/docs.json out/pages.json dry|run
"""
import hashlib, html as H, importlib.util, json, re, sys, urllib.parse, urllib.request

spec = importlib.util.spec_from_file_location('mf', 'scripts/migrate-files.py')
mf = importlib.util.module_from_spec(spec); spec.loader.exec_module(mf)

SPEC, MODE = json.load(open(sys.argv[1], encoding='utf-8')), sys.argv[4]
docs = json.load(open(sys.argv[2]))[0]['results']
pages = {p['slug']: p['body'] or '' for p in json.load(open(sys.argv[3]))[0]['results']}
BASE = 'https://sites.google.com/view/suvasillevski/'
UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130 Safari/537.36'}
q = lambda s: 'NULL' if s is None else "'" + str(s).replace("'", "''") + "'"
norm = lambda s: re.sub(r'\s+', ' ', s or '').strip()
key = lambda s: re.sub(r'[\W_]+', ' ', s or '').strip().lower()
note = lambda m: print(f'::notice::{m}', flush=True)
_cache = {}


def live(path):
    """Редовете на живата стара страница; връзките са ('L', име, адрес), текстът ('T', ред)."""
    if path in _cache:
        return _cache[path]
    s = urllib.request.urlopen(urllib.request.Request(BASE + urllib.parse.quote(path), headers=UA), timeout=60).read().decode('utf-8', 'replace')
    s = s[s.find('</head>'):]
    s = re.sub(r'(?is)<(script|style)\b.*?</\1>', '', s)

    def a(m):
        href = H.unescape(m.group(1))
        if 'google.com/url?' in href:
            href = urllib.parse.parse_qs(urllib.parse.urlsplit(href).query).get('q', [href])[0]
        if href.startswith(('/view/', '#')):
            return '\n' + re.sub(r'<[^>]+>', '', m.group(2)) + '\n'
        return '\n\x01' + href + '\x02' + re.sub(r'<[^>]+>', '', m.group(2)) + '\x03\n'
    s = re.sub(r'(?is)<a\b[^>]*href="([^"]+)"[^>]*>(.*?)</a>', a, s)
    s = re.sub(r'(?i)<br\s*/?>|</(p|div|h\d|li|section)>', '\n', s)
    out = []
    for l in re.sub(r'<[^>]+>', '', s).split('\n'):
        l = H.unescape(l).strip()
        if not l:
            continue
        m = re.fullmatch(r'\x01(.*)\x02(.*)\x03', l, re.S)
        if m:
            u, t = m.group(1), norm(m.group(2))
            if t and not u.startswith(('/view/', '#')) and 'shkolo' not in u and 'edu.mon' not in u:
                out.append(('L', t, u))
        else:
            out.append(('T', norm(l)))
    i = max(k for k, x in enumerate(out) if x == ('T', 'ВИЗИЯ'))
    _cache[path] = out[i + 1:]
    return _cache[path]


known = {}  # sha1 → вече качен файл
for d in docs:
    m = re.search(r'/files/(dokumenti/stari/([0-9a-f]{16})\.\w+)', d['file_url'] or '')
    if m:
        known[m.group(2)] = '/files/' + m.group(1)
need, sql = {}, []


def file_for(u):
    h = hashlib.sha1(u.encode()).hexdigest()[:16]
    if h in known:
        return known[h]
    need[u] = None
    return u  # заменя се след качването


def doc_id(*a):
    return 'sync-' + hashlib.sha1('|'.join(map(str, a)).encode()).hexdigest()[:16]


for sec in SPEC.get('show', []):
    print(f'=====БАЗА {sec}=====')
    for d in docs:
        if d['section'] == sec:
            print(f"  {d.get('category')} | {d.get('academic_year')} | {d.get('sort_order')} | {d['name']} | {d['file_url']}")
for path in SPEC.get('show_live', []):
    print(f'=====СТАРА {path}=====')
    for x in live(path):
        print('  ' + ' | '.join(x)[:300])

# 1) replace
for r in SPEC.get('replace', []):
    rows, seg, on = [], live(r['page']), False
    cat, order = None, 0
    for x in seg:
        if x[0] == 'T' and x[1].startswith(r['from']):
            on = True; continue
        if x[0] == 'T' and x[1].startswith(r['to']):
            break
        if not on:
            continue
        if x[0] == 'T':
            t = x[1]
            if re.match(r'^\d+ клас', t) or t.startswith('Графици'):
                cat = t; continue
            if t in r.get('skip', []) or t in ('-', '–'):
                continue
            if re.fullmatch(r'\d', t) and rows and rows[-1][2]:
                rows[-1][1] += t; continue
            rows.append([cat, t, None])
        else:
            _, t, u = x
            if rows and rows[-1][2] == u:
                rows[-1][1] += ' – ' + t; continue
            rows.append([cat, t, u])
    note(f'{r["section"]} {r["year"]}: {len(rows)} реда от старата страница (в базата досега {sum(1 for d in docs if d["section"] == r["section"] and d["academic_year"] == r["year"])})')
    sql.append(f"DELETE FROM site_documents WHERE section = {q(r['section'])} AND academic_year = {q(r['year'])};")
    for k, (c, t, u) in enumerate(rows):
        print(f'  {c} | {t} | {u or "(няма файл)"}')
        sql.append('INSERT INTO site_documents (id, name, file_url, academic_year, section, category, sort_order, archived) VALUES '
                   f"({q(doc_id(r['section'], r['year'], k, t, u))}, {q(t)}, {q(file_for(u) if u else '')}, {q(r['year'])}, {q(r['section'])}, {q(c)}, {k * 10}, 0);")

# 2) отделни документи — най-горе в групата си
for d in SPEC.get('docs', []):
    dup = [x for x in docs if x['section'] == d['section'] and key(x['name']) == key(d['name']) and (x['file_url'] or '')]
    if dup:
        note(f'вече има: {d["section"]} — {d["name"]}'); continue
    note(f'нов документ: {d["section"]} / {d.get("category")} / {d.get("year")} — {d["name"]}')
    yr = 'academic_year IS NULL' if d.get('year') is None else f"academic_year = {q(d['year'])}"
    ct = 'category IS NULL' if d.get('category') is None else f"category = {q(d['category'])}"
    pos = f"(SELECT COALESCE(MIN(sort_order), 10) - 10 FROM site_documents WHERE section = {q(d['section'])} AND {yr} AND {ct})"
    if d.get('after'):
        pos = f"(SELECT COALESCE(MAX(sort_order), 0) + 1 FROM site_documents WHERE section = {q(d['section'])} AND instr(name, {q(d["after"])}) = 1)"
    sql.append(f"DELETE FROM site_documents WHERE section = {q(d['section'])} AND name = {q(d['name'])} AND file_url = '';")
    sql.append('INSERT OR IGNORE INTO site_documents (id, name, file_url, academic_year, section, category, sort_order, archived) '
               f"SELECT {q(doc_id(d['section'], d['name'], d['url']))}, {q(d['name'])}, {q(file_for(d['url']))}, {q(d.get('year'))}, {q(d['section'])}, {q(d.get('category'))}, {pos}, 0;")

# 3) fill — „без файл“ в базата, а на старата страница вече има връзка със същото име
for f in SPEC.get('fill', []):
    links = {}
    for x in live(f['page']):
        if x[0] == 'L' and re.search(r'drive\.google|docs\.google|\.(pdf|docx?|xlsx?|pptx?)\b', x[2], re.I):
            links.setdefault(key(x[1]), set()).add(x[2])
    for d in docs:
        if d['section'] == f['section'] and not (d['file_url'] or '') and len(links.get(key(d['name']), ())) == 1:
            u = next(iter(links[key(d['name'])]))
            note(f'файл за „{d["name"]}“ ({f["section"]}, {d["academic_year"]})')
            sql.append(f"UPDATE site_documents SET file_url = {q(file_for(u))} WHERE section = {q(f['section'])} AND name = {q(d['name'])} AND file_url = '';")

# 4) текст
for t in SPEC.get('text', []):
    seg, on, md = live(t['page']), False, []
    for x in seg:
        if x[0] == 'T' and x[1].startswith(t['from']):
            on = True
        if x[0] == 'T' and x[1].startswith(t['to']):
            break
        if on and x[0] == 'T':
            md.append(('### ' if x[1] in t.get('headings', []) else '') + x[1])
    body = pages.get(t['slug'], '')
    if t['guard'] in body:
        note(f'{t["slug"]}: текстът вече е там'); continue
    if t['before'] not in body:
        sys.exit(f'::error::{t["slug"]}: няма „{t["before"]}“ в текста')
    block = '\n\n'.join(md) + '\n\n'
    note(f'{t["slug"]}: +{len(md)} реда текст')
    print(block)
    sql.append(f"UPDATE site_pages SET body = replace(body, {q(t['before'])}, {q(block + t['before'])}) WHERE slug = {q(t['slug'])} AND instr(body, {q(t['guard'])}) = 0;")
for t in SPEC.get('drop_lines', []):
    for line in t['lines']:
        sql.append(f"UPDATE site_pages SET body = replace(body, {q(chr(10) + chr(10) + line)}, '') WHERE slug = {q(t['slug'])};")

note(f'нови файлове за сваляне: {len(need)}')
if MODE != 'run':
    sys.exit(0)

import os, subprocess
from concurrent.futures import ThreadPoolExecutor
os.makedirs('out/f', exist_ok=True)


def one(u):
    try:
        data, ctype, ext = mf.fetch(u)
    except Exception as e:  # noqa: BLE001
        return u, None, str(e)
    k = 'dokumenti/stari/' + hashlib.sha1(u.encode()).hexdigest()[:16] + ext
    tmp = os.path.join('out/f', k.replace('/', '_'))
    open(tmp, 'wb').write(data)
    r = subprocess.run(['npx', 'wrangler', 'r2', 'object', 'put', f'{mf.BUCKET}/{k}', '--file', tmp, '--content-type', ctype, '--remote'], capture_output=True, text=True)
    os.remove(tmp)
    return (u, None, 'R2: ' + r.stderr[-200:]) if r.returncode else (u, '/files/' + k, None)


with ThreadPoolExecutor(8) as ex:
    for u, path, err in ex.map(one, list(need)):
        need[u] = path or ''
        if err:
            print(f'::warning::не стана: {u} — {err}')
note(f'качени {sum(1 for v in need.values() if v)} от {len(need)}')
out = '\n'.join(sql)
for u, p in need.items():
    out = out.replace(q(u), q(p))
open('out/sync.sql', 'w', encoding='utf-8').write(out + '\n')
