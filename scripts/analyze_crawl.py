"""Turn crawl.json into Semrush-style Errors / Warnings / Notices."""
import json, sys, re, collections, urllib.parse as up
sys.stdout.reconfigure(encoding='utf-8')
d = json.load(open(sys.argv[1], encoding='utf8'))
P, S = d['pages'], d['site']
HOST = 'bigdomainhost.in'
def norm(u):
    p = up.urlsplit(u); return up.urlunsplit((p.scheme, p.netloc.lower(), p.path or '/', p.query, ''))
E, W, N = collections.defaultdict(list), collections.defaultdict(list), collections.defaultdict(list)
html_pages = {u: p for u, p in P.items() if p.get('title') is not None or (p['code'] == 200 and 'html' in p.get('ctype', ''))}
sm = set(norm(u) for u in d['sitemap'])
indexable = {}
for u, p in P.items():
    c = p['code']
    if c >= 400 or c == 0: E[f'{c} page'].append(u)
    if c in (301, 302, 307, 308):
        (W if c != 301 else N)[f'{c} redirect'].append(f"{u} -> {p['location']}")
    if 'html' not in p.get('ctype', '') or c != 200: continue
    noidx = 'noindex' in (p.get('robots') or '') or 'noindex' in (p.get('xrobots') or '')
    canon = (p.get('canon') or [None])[0]
    if not p.get('canon'): W['missing canonical'].append(u)
    elif len(p['canon']) > 1: E['multiple canonicals'].append(u)
    elif norm(up.urljoin(u, canon)) != norm(u) and not u.endswith('index.html'): N['canonicalised to another URL'].append(f'{u} -> {canon}')
    if canon and 'bigdomainhost.com' in canon: E['canonical points to .com'].append(u)
    if not noidx and (not canon or norm(up.urljoin(u, canon)) == norm(u)): indexable[norm(u)] = p
    t = p.get('title') or ''
    if not t: E['missing title'].append(u)
    elif len(t) > 70: W['title too long (>70)'].append(f'{len(t)} {u}')
    elif len(t) < 30: N['title short (<30)'].append(f'{len(t)} {u}')
    ds = p.get('desc')
    if not noidx:
        if not ds: E['missing meta description'].append(u)
        elif len(ds) > 160: N['description long (>160)'].append(f'{len(ds)} {u}')
        elif len(ds) < 70: N['description short (<70)'].append(f'{len(ds)} {u}')
    if len(p.get('h1') or []) == 0: W['missing h1'].append(u)
    if len(p.get('h1') or []) > 1: W['multiple h1'].append(u)
    if p.get('h1') and t and p['h1'][0].strip().lower() == t.strip().lower(): N['h1 = title'].append(u)
    if not noidx and p.get('words', 0) < 200: W['low word count (<200)'].append(f"{p['words']} {u}")
    if p.get('text_ratio', 100) < 10: N['low text/HTML ratio (<10%)'].append(f"{p['text_ratio']} {u}")
    if p.get('nlinks', 0) > 250: W['too many on-page links'].append(f"{p['nlinks']} {u}")
    if p.get('ld_err'): E['invalid structured data'].append(f"{u} {p['ld_err']}")
    if not p.get('ld_types') and not noidx: N['no structured data'].append(u)
    if p.get('img_noalt'): W['images missing alt'].append(f"{u} {p['img_noalt'][:3]}")
    if p.get('mixed'): E['mixed content / http links'].append(f"{u} {p['mixed'][:3]}")
    if p.get('com_links'): W['links to old .com domain'].append(f"{u} {p['com_links'][:4]}")
    if p.get('retired'): W['retired product mention'].append(f"{u} {p['retired']}")
    if p.get('nofollow_int'): N['nofollow internal links'].append(f"{u} {p['nofollow_int'][:3]}")
    if not p.get('lang'): W['missing html lang'].append(u)
    if not p.get('viewport'): E['missing viewport'].append(u)
    if not p.get('og_image') and not noidx: N['missing og:image'].append(u)
    if p.get('og_url') and 'bigdomainhost.com' in p['og_url']: W['og:url on .com'].append(u)
    if p['ms'] > 2000: W['slow load (>2s HTML)'].append(f"{p['ms']}ms {u}")
    if p.get('size', 0) > 2_000_000: E['page > 2MB'].append(u)
    if not p.get('enc'): W['uncompressed HTML'].append(u)
    if noidx and norm(u) in sm: E['noindex page in sitemap'].append(u)
    if canon and norm(up.urljoin(u, canon)) != norm(u) and norm(u) in sm: E['non-canonical page in sitemap'].append(u)
    # hreflang
    hl = p.get('hreflang') or []
    for lang, href in hl:
        if not href: E['hreflang missing href'].append(u); continue
        h = norm(up.urljoin(u, href))
        if up.urlsplit(h).netloc != HOST: W['hreflang to other host'].append(f'{u} {lang} {href}'); continue
        tp = P.get(h) or P.get(up.urljoin(u, href))
        if tp is None: N['hreflang target not crawled'].append(f'{u} {lang} {href}'); continue
        if tp['code'] != 200: E['hreflang target not 200'].append(f"{u} {lang} {href} {tp['code']}")
        elif hl and h != norm(u):
            back = [norm(up.urljoin(h, x[1])) for x in tp.get('hreflang') or [] if x[1]]
            if norm(u) not in back: E['hreflang no return link'].append(f'{u} -> {href}')
    if hl and not any(norm(up.urljoin(u, x[1] or '')) == norm(u) for x in hl): W['hreflang missing self'].append(u)
    # heading order
    seq = p.get('hseq') or []
    for a, b in zip(seq, seq[1:]):
        if b > a + 1: N['heading level skipped'].append(f'{u} h{a}->h{b}'); break

# duplicates among indexable
for key, label in [('title', 'duplicate title'), ('desc', 'duplicate meta description'), ('content_hash', 'duplicate content')]:
    g = collections.defaultdict(list)
    for u, p in indexable.items():
        if p.get(key): g[p[key]].append(u)
    for k, us in g.items():
        if len(us) > 1: E[label].append(' | '.join(us))
g = collections.defaultdict(list)
for u, p in indexable.items():
    for h in (p.get('h1') or [])[:1]: g[h.lower()].append(u)
for k, us in g.items():
    if len(us) > 1: W['duplicate h1'].append(' | '.join(us))

# internal links
inl = d['inlinks']
for target, srcs in inl.items():
    p = P.get(target)
    if p is None:
        cand = [v for k, v in P.items() if norm(k) == target]
        p = cand[0] if cand else None
    if p and (p['code'] >= 400 or p['code'] == 0): E['broken internal link'].append(f"{target} ({p['code']}) from {srcs[:3]}")
    if p and p['code'] in (301, 302, 307, 308): W['internal link to redirect'].append(f"{target} -> {p['location']} from {srcs[:3]}")
for u in indexable:
    if u != norm('https://' + HOST + '/') and len([s for s in inl.get(u, []) if norm(s) != u]) == 0:
        W['orphan page (in sitemap, 0 incoming)' if u in sm else 'orphan page'].append(u)
    elif len(set(inl.get(u, [])) - {u}) == 1: N['only 1 incoming internal link'].append(u)
    if u not in sm: W['indexable page not in sitemap'].append(u)
for u in sm:
    if u not in {norm(k) for k in P}: E['sitemap URL not crawled'].append(u)
    else:
        p = P.get(u) or [v for k, v in P.items() if norm(k) == u][0]
        if p['code'] != 200: E['sitemap URL not 200'].append(f"{u} {p['code']}")
# fragments
ids = {norm(k): set(v.get('ids_set', [])) for k, v in P.items()}
for u, p in P.items():
    for t, f in p.get('frags', []):
        if t in ids and ids[t] and f not in ids[t] and f not in ('', 'top'): W['broken #anchor'].append(f'{u} -> {t}#{f}')

# external
for a, v in d['ext'].items():
    h = v['hops'] or [(a, 0)]
    c = h[-1][1]
    if c == 0 or c >= 400:
        (W if c in (403, 429, 999) else E)[f'broken external link ({c})'].append(f"{a} on {v['on'][:2]}")
    elif len(h) > 2: N['external redirect chain'].append(f"{a} ({len(h)-1} hops) on {v['on'][:1]}")
    elif len(h) == 2: N['external link redirects'].append(f"{a} -> {h[1][0]}")
    if a.startswith('http://') and 'archive.org' not in a: N['external http:// link'].append(a)
# resources
for a, v in d['res'].items():
    i = v['info'] or {}
    c = i.get('code', 0)
    if c != 200: E[f'broken resource ({c})'].append(f"{a} on {v['on'][:2]}")
    elif re.search(r'\.(js|css)(\?|$)', a) and not i.get('enc') and i.get('size', 0) > 1400: W['uncompressed JS/CSS'].append(a)
    elif re.search(r'\.(js|css)(\?|$)', a) and 'max-age' not in (i.get('cache') or ''): N['JS/CSS without caching'].append(a)
    if re.search(r'\.(png|jpe?g|webp|gif|svg|avif)(\?|$)', a, re.I) and i.get('size', 0) > 300_000: W['large image (>300KB)'].append(f"{i['size']} {a}")

print('SITE CHECKS')
for k, v in S.items():
    if k != 'robots_text': print(' ', k, v)
print('\npages crawled', len(P), '| html 200', len(html_pages), '| indexable', len(indexable), '| sitemap', len(sm), '| external', len(d['ext']), '| resources', len(d['res']))
for name, grp in [('ERRORS', E), ('WARNINGS', W), ('NOTICES', N)]:
    print(f'\n===== {name}: {sum(len(v) for v in grp.values())}')
    for k, v in sorted(grp.items(), key=lambda x: -len(x[1])):
        print(f'-- {k}: {len(v)}')
        for x in v[:int(sys.argv[2]) if len(sys.argv) > 2 else 8]: print('   ', x)
