#!/usr/bin/env python3
"""Сравнява стария Google сайт (наживо) с пренесеното съдържание: кои връзки/документи и кои
редове текст има сега на старите страници, а ги няма нито в seed/old-site.json, нито в базата.

  python3 -I scripts/site-diff.py out/docs.json out/pages.json   # пише out/diff.json и обобщение в лога
"""
import ast, hashlib, html as H, json, re, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

BASE = 'https://sites.google.com/view/suvasillevski/'
UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130 Safari/537.36'}
src = open('scripts/import-old-site.py', encoding='utf-8').read()
PAGES = ast.literal_eval(re.search(r'^PAGES = (\{.*?^\})', src, re.S | re.M).group(1))
SKIP = {'секция-актуално', 'начало', 'контакти'}

docs = json.load(open(sys.argv[1]))[0]['results']
dbpages = {p['slug']: p['body'] or '' for p in json.load(open(sys.argv[2]))[0]['results']}
old = json.load(open('seed/old-site.json', encoding='utf-8'))
oldtext = '\n'.join([p['body'] or '' for p in old['pages']] + [n.get('content') or '' for n in old['news']] + list(dbpages.values()))

ID = re.compile(r'(?:/d/|[?&]id=|/folders/)([A-Za-z0-9_-]{20,})')
def key(u):
    m = ID.search(u)
    return ('id', m.group(1)) if m else ('url', u.split('#')[0].rstrip('/'))

known = {key(u) for u in re.findall(r'https?://[^\s)\]"\'<>]+', oldtext)}
dbnames = {re.sub(r'\W+', ' ', d['name']).strip().lower() for d in docs}
dburls = '\n'.join(d['file_url'] or '' for d in docs)
known |= {key(u) for u in re.findall(r'https?://[^\s)\]"\'<>]+', dburls)}
norm = lambda s: re.sub(r'[\W_]+', ' ', s).strip().lower()
oldlines = {norm(l) for l in re.sub(r'\[([^\]]*)\]\([^)]*\)', r'\1\n', oldtext).split('\n')}


def get(path):
    url = BASE + urllib.parse.quote(path)
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return r.read().decode('utf-8', 'replace')


def parse(s):
    s = s[s.find('</head>'):]
    links = []
    for href, inner in re.findall(r'(?is)<a\b[^>]*href="([^"]+)"[^>]*>(.*?)</a>', s):
        href = H.unescape(href)
        if 'google.com/url?' in href:
            href = urllib.parse.parse_qs(urllib.parse.urlsplit(href).query).get('q', [href])[0]
        links.append((href, H.unescape(re.sub(r'<[^>]+>', '', inner)).strip()))
    for u in re.findall(r'https://(?:drive|docs)\.google\.com/[^"\'\s\\<>]+', s.replace('\\/', '/')):
        links.append((H.unescape(u), ''))
    t = re.sub(r'(?is)<(script|style)\b.*?</\1>', '', s)
    t = re.sub(r'(?i)<br\s*/?>|</(p|div|h\d|li|section)>', '\n', t)
    lines = [H.unescape(l).strip() for l in re.sub(r'<[^>]+>', '', t).split('\n')]
    return links, [l for l in lines if l]


paths = [p for p in PAGES if p not in SKIP]
with ThreadPoolExecutor(8) as ex:
    pages = dict(zip(paths, ex.map(lambda p: parse(get(p)), paths)))

# нови страници: връзки към сайта, които не са в PAGES
newpages = set()
for links, _ in pages.values():
    for u, _t in links:
        if u.startswith(BASE):
            k = urllib.parse.unquote(u[len(BASE):]).split('#')[0].split('?')[0].strip('/')
            if k and k not in PAGES and k not in SKIP and not k.startswith('секция-актуално') and k != 'архив-2023-2024':
                newpages.add(k)

# редове, които се повтарят на много страници (менюто, долната част) — не се броят
from collections import Counter
cnt = Counter(l for _, ls in pages.values() for l in set(ls))
common = {l for l, c in cnt.items() if c > len(pages) / 3}

report = {}
for p, (links, lines) in pages.items():
    seen, nl = set(), []
    for u, t in links:
        if not re.search(r'drive\.google|docs\.google|\.(pdf|docx?|xlsx?|pptx?)\b', u, re.I):
            continue
        k = key(u)
        if k in known or k in seen:
            continue
        seen.add(k)
        h = hashlib.sha1(u.encode()).hexdigest()[:16]
        if h in dburls or (t and norm(t) in dbnames):
            continue
        nl.append({'name': t, 'url': u})
    tl = [l for l in lines if l not in common and len(norm(l)) > 3 and norm(l) not in oldlines]
    if nl or tl:
        report[p] = {'slug': PAGES[p][0], 'new_links': nl, 'new_text': tl}

json.dump({p: {'links': l, 'lines': t} for p, (l, t) in pages.items()}, open('out/live.json', 'w'), ensure_ascii=False, indent=1)
json.dump({'new_pages': sorted(newpages), 'pages': report}, open('out/diff.json', 'w'), ensure_ascii=False, indent=1)
print(f'::notice::нови страници: {sorted(newpages) or "няма"}')
for p, r in report.items():
    print(f'::notice::{r["slug"]}: {len(r["new_links"])} нови документа, {len(r["new_text"])} нови реда текст')
    for d in r['new_links']:
        print(f'  ДОК {d["name"]} | {d["url"]}')
    for l in r['new_text'][:40]:
        print(f'  ТЕКСТ {l[:200]}')
if not report:
    print('::notice::Няма нови документи или текст по старите страници')
