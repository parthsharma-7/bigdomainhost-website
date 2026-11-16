"""Pre-deploy check for the issues Semrush Site Audit reports, run on given pages against the whole site.

Usage: python scripts/audit_pages.py page1.html [page2.html ...] [--external]
Checks: title/description length and uniqueness, one H1 and H1 uniqueness, canonical, og:image file,
image alt text, word count, JSON-LD parses, internal links resolve (files and #anchors),
incoming internal links (>= 2), sitemap entry, and with --external every external link answers 200
to SemrushBot without a redirect chain. Exit code 1 if anything fails.
"""
import glob, html, json, os, re, subprocess, sys
from html.parser import HTMLParser

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public_html')
os.chdir(ROOT)
UA = 'Mozilla/5.0 (compatible; SemrushBot/7~bl; +http://www.semrush.com/bot.html)'
pages = [p for p in sys.argv[1:] if p.endswith('.html')]
EXTERNAL = '--external' in sys.argv


class P(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.h1 = []; self.ids = set(); self.links = []; self.imgs = []; self.text = []; self._in = None; self._skip = 0
        self._h1buf = None

    def handle_starttag(self, tag, a):
        a = dict(a)
        if 'id' in a: self.ids.add(a['id'])
        if tag in ('script', 'style'): self._skip += 1
        if tag == 'h1': self._h1buf = []
        if tag == 'a' and 'href' in a: self.links.append(a['href'])
        if tag == 'img': self.imgs.append(a)

    def handle_endtag(self, tag):
        if tag in ('script', 'style'): self._skip -= 1
        if tag == 'h1' and self._h1buf is not None:
            self.h1.append(' '.join(''.join(self._h1buf).split())); self._h1buf = None

    def handle_data(self, d):
        if self._skip: return
        if self._h1buf is not None: self._h1buf.append(d)
        self.text.append(d)


def parse(f):
    s = open(f, encoding='utf8').read()
    p = P(); p.feed(s)
    return s, p


site = {}
for f in glob.glob('*.html'):
    s, p = parse(f)
    robots = re.search(r'<meta name="robots" content="([^"]*)"', s)
    site[f] = dict(s=s, p=p, title=(re.search(r'<title>(.*?)</title>', s, re.S) or [None, ''])[1].strip(),
                   desc=(re.search(r'<meta name="description" content="([^"]*)"', s) or [None, ''])[1],
                   noindex=bool(robots and 'noindex' in robots.group(1)))

sitemap = open('sitemap.xml', encoding='utf8').read()
fails = []
ext_urls = set()
for f in pages:
    d = site[f]; s = d['s']; p = d['p']
    err = lambda m: fails.append(f'{f}: {m}')
    t = html.unescape(d['title']); de = html.unescape(d['desc'])
    if not 30 <= len(t) <= 65: err(f'title length {len(t)}')
    if not 70 <= len(de) <= 160: err(f'description length {len(de)}')
    for g, o in site.items():
        if g == f or o['noindex']: continue
        if o['title'] == d['title']: err(f'duplicate title with {g}')
        if o['desc'] == d['desc']: err(f'duplicate description with {g}')
        if o['p'].h1 and p.h1 and o['p'].h1[0] == p.h1[0]: err(f'duplicate H1 with {g}')
    if len(p.h1) != 1: err(f'{len(p.h1)} H1 tags')
    if f'<link rel="canonical" href="https://bigdomainhost.com/{f}">' not in s: err('canonical missing or wrong')
    og = re.search(r'<meta property="og:image" content="https://bigdomainhost.com/([^"]+)"', s)
    if not og or not os.path.exists(og.group(1)): err(f'og:image file missing: {og and og.group(1)}')
    for im in p.imgs:
        if 'alt' not in im: err(f'img without alt attribute: {im.get("src")}')
    words = len(' '.join(p.text).split())
    if words < 600: err(f'low word count {words}')
    for b in re.findall(r'<script type="application/ld\+json">(.*?)</script>', s, re.S):
        try: json.loads(b)
        except Exception as e: err(f'JSON-LD does not parse: {e}')
    for h in p.links:
        if h.startswith(('mailto:', 'tel:', 'https://wa.me/')): continue
        if h.startswith('http://'): err(f'http link {h}')
        if h.startswith('https://'):
            if not h.startswith('https://bigdomainhost.com/') and 'cloud.bigdomainhost.com' not in h: ext_urls.add(h)
            continue
        path, _, frag = h.partition('#')
        path = path.split('?')[0] or f
        if not os.path.exists(path): err(f'broken internal link {h}'); continue
        if frag and '=' not in frag and frag not in site.get(path, {'p': P()})['p'].ids: err(f'missing anchor {h}')  # #plan=... is read by JS
    incoming = [g for g, o in site.items() if g != f and re.search(r'href="(?:https://bigdomainhost\.com/)?' + re.escape(f) + r'(?:[#"])', o['s'])]
    if len(incoming) < 2: err(f'only {len(incoming)} incoming internal links')
    if f'<loc>https://bigdomainhost.com/{f}</loc>' not in sitemap: err('not in sitemap.xml')
    print(f'{f}: title {len(t)}, desc {len(de)}, words {words}, incoming {len(incoming)}')

if EXTERNAL:
    for u in sorted(ext_urls):
        r = subprocess.run(['curl', '-s', '-o', os.devnull, '-w', '%{http_code} %{num_redirects}', '-L', '--max-time', '25', '-A', UA, u],
                           capture_output=True, text=True)
        code, red = (r.stdout.split() + ['000', '0'])[:2]
        flag = '' if code == '200' and int(red) <= 1 else '  <-- FAIL'
        print(f'  {code} redirects={red} {u}{flag}')
        if flag: fails.append(f'external {code} ({red} redirects): {u}')

print('\nFAILS:' if fails else '\nALL CHECKS PASSED', *fails, sep='\n  ')
sys.exit(1 if fails else 0)
