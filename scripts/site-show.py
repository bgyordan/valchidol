#!/usr/bin/env python3
"""Показва в лога стари страници с връзките на място (⟦име|адрес⟧) и документите им в базата.

  python3 -I scripts/site-show.py out/docs.json out/pages.json път1 път2 ...
"""
import html as H, json, re, sys, urllib.parse, urllib.request
BASE = 'https://sites.google.com/view/suvasillevski/'
UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130 Safari/537.36'}
src = open('scripts/import-old-site.py', encoding='utf-8').read()
import ast
PAGES = ast.literal_eval(re.search(r'^PAGES = (\{.*?^\})', src, re.S | re.M).group(1))
docs = json.load(open(sys.argv[1]))[0]['results']
dbp = {p['slug']: p['body'] or '' for p in json.load(open(sys.argv[2]))[0]['results']}


def link(m):
    href = H.unescape(m.group(1))
    if 'google.com/url?' in href:
        href = urllib.parse.parse_qs(urllib.parse.urlsplit(href).query).get('q', [href])[0]
    inner = H.unescape(re.sub(r'<[^>]+>', '', m.group(2))).strip()
    return f'\n⟦{inner}|{href}⟧\n'


for path in sys.argv[3:]:
    url = BASE + urllib.parse.quote(path)
    s = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read().decode('utf-8', 'replace')
    s = s[s.find('</head>'):]
    s = re.sub(r'(?is)<(script|style)\b.*?</\1>', '', s)
    s = re.sub(r'(?is)<a\b[^>]*href="([^"]+)"[^>]*>(.*?)</a>', link, s)
    s = re.sub(r'(?is)<(?:iframe|div)\b[^>]*(?:src|data-url|data-embed-open-url)="([^"]*(?:drive|docs)\.google\.com[^"]*)"[^>]*>', lambda m: '\n⟦EMBED|' + H.unescape(m.group(1)) + '⟧\n', s)
    s = re.sub(r'(?i)<br\s*/?>|</(p|div|h\d|li|section)>', '\n', s)
    lines = [H.unescape(l).strip() for l in re.sub(r'<[^>]+>', '', s).split('\n')]
    lines = [l for l in lines if l]
    i = max((k for k, l in enumerate(lines) if l == 'ВИЗИЯ'), default=0)
    slug = PAGES[path][0]
    print(f'=====СТРАНИЦА {path} → {slug}=====')
    for l in lines[i + 1:]:
        print(l[:400])
    print(f'=====БАЗА {slug}=====')
    for d in sorted((d for d in docs if d['section'] == slug), key=lambda d: (d.get('category') or '', d.get('academic_year') or '', d.get('sort_order') or 0)):
        print(f"{d.get('category')} | {d.get('academic_year')} | {d['name']} | {d['file_url']}")
    print('ТЕКСТ:', dbp.get(slug, '')[:2500])
