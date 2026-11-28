"""Semrush-style Site Audit of the LIVE site. Crawls https://bigdomainhost.in from / and sitemap.xml as SemrushBot.
Usage: python crawl_audit.py out.json
"""
import concurrent.futures as cf, gzip, hashlib, html, json, re, sys, time, urllib.parse as up, urllib.request as ur, zlib
from html.parser import HTMLParser
sys.stdout.reconfigure(encoding='utf-8')
ROOT = 'https://bigdomainhost.in/'
HOST = 'bigdomainhost.in'
UA = 'Mozilla/5.0 (compatible; SemrushBot/7~bl; +http://www.semrush.com/bot.html)'
BUA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'

class NoRedir(ur.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None
OP = ur.build_opener(NoRedir)

def fetch(u, ua=UA, method='GET', body=True, timeout=30):
    t = time.time()
    try:
        r = OP.open(ur.Request(u, method=method, headers={'User-Agent': ua, 'Accept-Encoding': 'gzip, deflate', 'Accept': '*/*'}), timeout=timeout)
        code, hd = r.status, dict(r.headers)
        data = r.read() if body else b''
    except ur.HTTPError as e:
        code, hd = e.code, dict(e.headers or {})
        data = e.read() if body else b''
    except Exception as e:
        return dict(code=0, err=str(e)[:120], headers={}, body=b'', ms=int((time.time()-t)*1000))
    enc = (hd.get('Content-Encoding') or hd.get('content-encoding') or '').lower()
    raw = len(data)
    try:
        if enc == 'gzip': data = gzip.decompress(data)
        elif enc == 'deflate': data = zlib.decompress(data)
        elif enc == 'br':
            try:
                import brotli; data = brotli.decompress(data)
            except ImportError: pass
    except Exception: pass
    return dict(code=code, headers={k.lower(): v for k, v in hd.items()}, body=data, ms=int((time.time()-t)*1000), raw=raw, enc=enc)

def chain(u, ua=UA, maxhops=6):
    hops = []
    cur = u
    for _ in range(maxhops):
        r = fetch(cur, ua=ua, body=False, method='GET')
        hops.append((cur, r['code']))
        if r['code'] in (301, 302, 303, 307, 308):
            cur = up.urljoin(cur, r['headers'].get('location', ''))
            continue
        break
    return hops

class P(HTMLParser):
    def __init__(s):
        super().__init__(convert_charrefs=True)
        s.title = None; s._t = None; s.meta = {}; s.links = []; s.alinks = []; s.imgs = []; s.h1 = []; s._h1 = None
        s.canon = []; s.hreflang = []; s.ldjson = []; s._ld = None; s.text = []; s._skip = 0; s.ids = set(); s.res = []; s.h = []
        s.lang = None
    def handle_starttag(s, tag, a):
        a = dict(a)
        if a.get('id'): s.ids.add(a['id'])
        if tag == 'html': s.lang = a.get('lang')
        if tag == 'title': s._t = []
        if tag == 'meta':
            k = (a.get('name') or a.get('property') or '').lower()
            if k: s.meta[k] = a.get('content', '')
        if tag == 'link':
            rel = (a.get('rel') or '').lower()
            if rel == 'canonical': s.canon.append(a.get('href'))
            if rel == 'alternate' and a.get('hreflang'): s.hreflang.append((a['hreflang'], a.get('href')))
            if rel in ('stylesheet', 'preload', 'icon', 'modulepreload') and a.get('href'): s.res.append(a['href'])
        if tag == 'script':
            if a.get('type') == 'application/ld+json': s._ld = []
            elif a.get('src'): s.res.append(a['src'])
            s._skip += 1
        if tag == 'style': s._skip += 1
        if tag == 'a' and a.get('href') is not None: s.alinks.append((a['href'], a.get('rel', ''), a.get('target', '')))
        if tag == 'img': s.imgs.append(a)
        if tag == 'h1': s._h1 = []
        if tag in ('h1', 'h2', 'h3', 'h4', 'h5', 'h6'): s.h.append(int(tag[1]))
    def handle_endtag(s, tag):
        if tag == 'title' and s._t is not None: s.title = ''.join(s._t).strip(); s._t = None
        if tag == 'script':
            s._skip -= 1
            if s._ld is not None: s.ldjson.append(''.join(s._ld)); s._ld = None
        if tag == 'style': s._skip -= 1
        if tag == 'h1' and s._h1 is not None: s.h1.append(' '.join(''.join(s._h1).split())); s._h1 = None
    def handle_data(s, d):
        if s._t is not None: s._t.append(d)
        if s._ld is not None: s._ld.append(d); return
        if s._skip: return
        if s._h1 is not None: s._h1.append(d)
        s.text.append(d)

def norm(u):
    p = up.urlsplit(u)
    return up.urlunsplit((p.scheme, p.netloc.lower(), p.path or '/', p.query, ''))

# ---- site-level checks
site = {}
site['robots'] = fetch(ROOT + 'robots.txt')
robots_txt = site['robots']['body'].decode('utf8', 'replace')
sm = fetch(ROOT + 'sitemap.xml')
smtxt = sm['body'].decode('utf8', 'replace')
sitemap_urls = [html.unescape(x) for x in re.findall(r'<loc>\s*(.*?)\s*</loc>', smtxt)]
site_checks = {
    'robots_code': site['robots']['code'],
    'robots_has_sitemap': 'sitemap:' in robots_txt.lower(),
    'robots_text': robots_txt[:3000],
    'sitemap_code': sm['code'], 'sitemap_count': len(sitemap_urls),
    'sitemap_dupes': sorted({u for u in sitemap_urls if sitemap_urls.count(u) > 1}),
    'sitemap_foreign': [u for u in sitemap_urls if up.urlsplit(u).netloc != HOST],
}
for label, u in [('http_root', 'http://bigdomainhost.in/'), ('www_root', 'https://www.bigdomainhost.in/'), ('http_www', 'http://www.bigdomainhost.in/'),
                 ('com_root', 'https://bigdomainhost.com/'), ('com_page', 'https://bigdomainhost.com/vps-hosting.html'), ('www_com', 'https://www.bigdomainhost.com/pricing.html'),
                 ('http_com', 'http://bigdomainhost.com/about.html'), ('index_html', 'https://bigdomainhost.in/index.html'), ('trailing', 'https://bigdomainhost.in/vps-hosting.html/'),
                 ('nohtml', 'https://bigdomainhost.in/vps-hosting'), ('uppercase', 'https://bigdomainhost.in/VPS-HOSTING.html')]:
    site_checks[label] = chain(u)
nf = fetch(ROOT + 'this-page-does-not-exist-xyz.html')
site_checks['soft404'] = nf['code']
site_checks['llms'] = fetch(ROOT + 'llms.txt', body=False)['code']
r = fetch(ROOT)
site_checks['root_headers'] = {k: v for k, v in r['headers'].items() if k in ('strict-transport-security', 'content-encoding', 'cache-control', 'x-robots-tag', 'content-security-policy', 'x-content-type-options', 'server', 'cf-cache-status')}
for bot, ua in [('GPTBot', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)'),
                ('OAI-SearchBot', 'Mozilla/5.0 (compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot)'),
                ('ClaudeBot', 'Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)'),
                ('Claude-SearchBot', 'Mozilla/5.0 (compatible; Claude-SearchBot/1.0; +https://www.anthropic.com)'),
                ('PerplexityBot', 'Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)'),
                ('Google-Extended', 'Mozilla/5.0 (compatible; Google-Extended)'),
                ('Bingbot', 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)'),
                ('Googlebot', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'),
                ('Applebot', 'Mozilla/5.0 (compatible; Applebot/0.1; +http://www.apple.com/go/applebot)'),
                ('meta-externalagent', 'meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)'),
                ('SemrushBot', UA), ('AhrefsBot', 'Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)')]:
    site_checks['bot_' + bot] = fetch(ROOT + 'vps-hosting.html', ua=ua, body=False)['code']

# ---- crawl
pages = {}
queue = [ROOT] + [u for u in sitemap_urls if up.urlsplit(u).netloc == HOST]
seen = set(norm(u) for u in queue)
inlinks = {}
ext = {}
resources = {}
def crawl_one(u):
    r = fetch(u)
    return u, r
while queue:
    batch, queue = queue[:12], queue[12:]
    with cf.ThreadPoolExecutor(8) as ex:
        for u, r in ex.map(crawl_one, batch):
            pg = dict(code=r['code'], ms=r['ms'], size=len(r['body']), raw=r.get('raw', 0), enc=r.get('enc', ''),
                      ctype=r['headers'].get('content-type', ''), xrobots=r['headers'].get('x-robots-tag', ''),
                      location=r['headers'].get('location', ''), cf=r['headers'].get('cf-cache-status', ''))
            pages[u] = pg
            if r['code'] in (301, 302, 307, 308):
                t = up.urljoin(u, pg['location'])
                if up.urlsplit(t).netloc == HOST and norm(t) not in seen:
                    seen.add(norm(t)); queue.append(t)
                continue
            if r['code'] != 200 or 'html' not in pg['ctype']: continue
            s = r['body'].decode('utf8', 'replace')
            p = P(); p.feed(s)
            words = ' '.join(p.text).split()
            pg.update(title=p.title, desc=p.meta.get('description'), robots=p.meta.get('robots', ''), h1=p.h1, canon=p.canon,
                      hreflang=p.hreflang, lang=p.lang, og_title=p.meta.get('og:title'), og_image=p.meta.get('og:image'), og_url=p.meta.get('og:url'),
                      twitter=p.meta.get('twitter:card'), viewport='viewport' in p.meta, words=len(words),
                      text_ratio=round(len(' '.join(words)) / max(1, len(s)) * 100, 1), nlinks=len(p.alinks),
                      hseq=p.h[:60], ids=len(p.ids),
                      content_hash=hashlib.md5(' '.join(words).encode()).hexdigest())
            ld_err = []
            types = []
            for j in p.ldjson:
                try:
                    o = json.loads(j)
                    for it in (o if isinstance(o, list) else o.get('@graph', [o]) if isinstance(o, dict) else []):
                        if isinstance(it, dict): types.append(str(it.get('@type')))
                except Exception as e: ld_err.append(str(e)[:80])
            pg['ld_types'] = types; pg['ld_err'] = ld_err
            pg['img_noalt'] = [i.get('src') for i in p.imgs if 'alt' not in i]
            pg['img_nodims'] = [i.get('src') for i in p.imgs if not (i.get('width') and i.get('height'))]
            pg['mixed'] = [x for x in re.findall(r'(?:src|href)="(http://[^"]+)"', s) if 'web.archive.org' not in x and 'technet.microsoft.com' not in x]
            pg['com_links'] = sorted(set(re.findall(r'https?://(?:www\.)?bigdomainhost\.com[^"\'\s<)]*', s)))
            pg['retired'] = sorted(set(re.findall(r'(windows-hosting|cloud-hosting\.html|business-email|domain-registration|my\.bigdomainhost)', s, re.I)))
            ints = []
            for href, rel, tgt in p.alinks:
                if href.startswith(('mailto:', 'tel:', 'javascript:', 'sms:', 'whatsapp:')): continue
                a = up.urljoin(u, html.unescape(href))
                sp = up.urlsplit(a)
                if sp.scheme not in ('http', 'https'): continue
                if sp.netloc == HOST:
                    ints.append((a, 'nofollow' in rel))
                    n = norm(a)
                    inlinks.setdefault(n, set()).add(u)
                    if n not in seen:
                        seen.add(n); queue.append(up.urlunsplit((sp.scheme, sp.netloc, sp.path, sp.query, '')))
                    if sp.fragment:
                        pg.setdefault('frags', []).append((n, sp.fragment))
                else:
                    ext.setdefault(up.urlunsplit((sp.scheme, sp.netloc, sp.path, sp.query, sp.fragment and '' or '')), set()).add(u)
            pg['nofollow_int'] = [a for a, nf_ in ints if nf_]
            pg['ids_set'] = sorted(p.ids)
            for rr in p.res + [i.get('src') for i in p.imgs if i.get('src')] + ([pg['og_image']] if pg['og_image'] else []):
                a = up.urljoin(u, rr)
                resources.setdefault(a, set()).add(u)
    print('crawled', len(pages), 'queue', len(queue), flush=True)

# ---- resources
def res_check(a):
    r = fetch(a, ua=UA, body=True, timeout=30)
    return a, dict(code=r['code'], size=len(r['body']), raw=r.get('raw', 0), enc=r.get('enc', ''), ctype=r['headers'].get('content-type', ''), cache=r['headers'].get('cache-control', ''))
resinfo = {}
with cf.ThreadPoolExecutor(8) as ex:
    for a, v in ex.map(res_check, list(resources)): resinfo[a] = v
print('resources', len(resinfo), flush=True)

# ---- external links: archive.org sequential, others parallel
def ext_check(a):
    h = chain(a)
    return a, h
extinfo = {}
arch = [a for a in ext if 'archive.org' in a]
other = [a for a in ext if 'archive.org' not in a]
with cf.ThreadPoolExecutor(8) as ex:
    for a, h in ex.map(ext_check, other): extinfo[a] = h
print('external', len(extinfo), flush=True)
for a in arch:
    extinfo[a] = chain(a); time.sleep(2)
# retry anything 0/429/5xx once, slowly
for a, h in list(extinfo.items()):
    if h[-1][1] in (0, 429) or h[-1][1] >= 500:
        time.sleep(1.5); extinfo[a] = chain(a)
print('external done', len(extinfo), flush=True)

json.dump(dict(site=site_checks, sitemap=sitemap_urls, pages=pages, inlinks={k: sorted(v) for k, v in inlinks.items()},
               ext={k: dict(hops=extinfo.get(k), on=sorted(v)) for k, v in ext.items()},
               res={k: dict(info=resinfo.get(k), on=sorted(v)[:5]) for k, v in resources.items()}),
          open(sys.argv[1], 'w', encoding='utf8'), indent=1, default=str)
print('done')
