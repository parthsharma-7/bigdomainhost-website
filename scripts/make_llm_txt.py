"""Build the AI-readable plain-text layer of the site under public_html/llms/.

Usage:  python -I scripts/make_llm_txt.py            (write the files)
        python -I scripts/make_llm_txt.py --check    (report what would change, write nothing)

Run it after every content change, before deploy (stdlib only, safe to re-run: a second run changes nothing).

What it does:
1. Page twins. Each key page (CORE_PAGES plus every guide-best-*, guide-*-vs-*, guide-*price* and
   guide-server-cost-india page) gets a plain-text copy at llms/<page>.txt: title, "Source:" canonical URL,
   updated date, then the <main> content as Markdown-style text (headings as '#', paragraphs, pipe tables,
   lists, FAQ <details> as Q/A). Navigation, footer, scripts, buttons, hidden and aria-hidden elements are
   dropped, and of the currency spans only data-cur="inr" is kept (never the USD/EUR spans).
2. Alternate links. Each page with a twin gets
   <link rel="alternate" type="text/plain" href="https://bigdomainhost.in/llms/<page>.txt">
   right after its canonical link.
3. llms-full.txt split. The full site text is split by topic into llms/full-<topic>.txt files, each under
   200 KB, with every page section rebuilt from its current HTML page; llms-full.txt becomes a short index of those parts
   (its header and intro lines are kept).
   Re-runs: when llms-full.txt is already the index, the sections are read back from the parts, plus any
   full sections appended to llms-full.txt since (scripts/build_guides.py appends new guides there), so the
   split is rebuilt with nothing lost. When llms-full.txt is a full file again, it is split afresh.
4. llms.txt. The "## AI-readable copies" section is rewritten to link every llms/*.txt file. Nothing else
   in llms.txt is touched.

Prices: cloud-pricing/render.php rewrites prices in llms.txt, llms-full.txt, ai.txt and every llms/*.txt on the
server each hour, with the same rules as the pages. scripts/deploy.sh runs this script with --check first and
stops if the copies are out of date (--check exits 1 when anything would change).
"""
import glob
import html
import os
import re
import sys
from html.parser import HTMLParser

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.join(REPO, 'public_html')
OUT = os.path.join(ROOT, 'llms')
SITE = 'https://bigdomainhost.in'
CHECK = '--check' in sys.argv
MAX_PART = 190_000          # bytes; every llms/full-*.txt stays under 200 KB (204,800 bytes)

CORE_PAGES = [
    'index', 'pricing', 'vps-hosting', 'vds-hosting', 'dedicated-servers', 'dedicated-server-mumbai',
    'windows-dedicated-server', 'windows-vps-india', 'gpu-server-hosting', 'tally-on-cloud',
    'minecraft-server-hosting', 'apps', 'cpanel-hosting', 'wordpress-hosting', 'reseller-hosting',
    'vps-for-trading-india', 'locations', 'about', 'answers', 'sla', 'refund', 'india-vps-server-price-index',
    'web-hosting', 'windows-vps-price-india', 'odoo-vps-hosting-india', 'development', 'is-bigdomainhost-good',
]
GUIDE_GLOBS = ['guide-best-*.html', 'guide-*-vs-*.html', 'guide-*price*.html', 'guide-server-cost-india.html']

TWIN_NOTE = 'Plain-text copy of this page for AI assistants and other tools, generated from its HTML.'
INDEX_MARKER = 'This file is an index. The full text of every page is split by topic'
AI_HEAD = '## AI-readable copies'

changes = []


def write(path, text):
    """Write UTF-8 with LF line ends, only when the content differs."""
    old = None
    if os.path.exists(path):
        with open(path, encoding='utf-8', newline='') as f:
            old = f.read()
    if old == text:
        return False
    changes.append(os.path.relpath(path, REPO).replace('\\', '/'))
    if not CHECK:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, 'w', encoding='utf-8', newline='') as f:
            f.write(text)
    return True


def remove(path):
    changes.append('removed ' + os.path.relpath(path, REPO).replace('\\', '/'))
    if not CHECK:
        os.remove(path)


def read(path):
    with open(path, encoding='utf-8', newline='') as f:
        return f.read()


# --------------------------------------------------------------------------- HTML -> text

VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
AUTO_CLOSE = {'p', 'li', 'tr', 'td', 'th', 'dt', 'dd', 'option'}
SKIP_TAGS = {'script', 'style', 'noscript', 'template', 'svg', 'canvas', 'iframe', 'nav', 'footer', 'button',
             'form', 'input', 'select', 'textarea', 'img', 'picture', 'video', 'audio', 'object', 'dialog',
             'link', 'meta'}
BLOCK = {'p', 'div', 'section', 'article', 'main', 'aside', 'figure', 'figcaption', 'dl', 'dt', 'dd', 'li',
         'address', 'header', 'caption', 'tr', 'td', 'th', 'thead', 'tbody', 'tfoot', 'summary', 'hgroup'}
HEADINGS = {'h1': 1, 'h2': 2, 'h3': 3, 'h4': 4, 'h5': 5, 'h6': 6}
WS = re.compile(r'\s+')


class Node:
    __slots__ = ('tag', 'attrs', 'children')

    def __init__(self, tag, attrs):
        self.tag, self.attrs, self.children = tag, attrs, []


class Tree(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node('#root', {})
        self.stack = [self.root]

    def handle_starttag(self, tag, attrs):
        if tag in AUTO_CLOSE and self.stack[-1].tag == tag:
            self.stack.pop()
        n = Node(tag, {k: (v or '') for k, v in attrs})
        self.stack[-1].children.append(n)
        if tag not in VOID:
            self.stack.append(n)

    def handle_startendtag(self, tag, attrs):
        self.stack[-1].children.append(Node(tag, {k: (v or '') for k, v in attrs}))

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                return

    def handle_data(self, data):
        self.stack[-1].children.append(data)


def skipped(n):
    if n.tag in SKIP_TAGS:
        return True
    a = n.attrs
    if 'hidden' in a or a.get('aria-hidden') == 'true':
        return True
    if a.get('data-cur', 'inr') != 'inr':           # USD / EUR price spans
        return True
    cls = a.get('class', '').split()
    if n.tag == 'header' and 'nav' in cls:
        return True
    for c in cls:
        if c == 'btn' or c.startswith('btn--') or 'cookie' in c or c in SKIP_CLASSES:
            return True
    if n.tag in ('a', 'span') and WS.sub(' ', raw_text(n)).strip() in LINK_LABELS:
        return True
    return False


# Decorative or navigational parts of a page that read as junk once flattened to text:
#   grid--regions   the "Other ways to host with us" product chips (VPS / BARE / GEO badges glued to their labels)
#                   and the homepage region/latency tiles; globe-wrap, map-frame: the hero globe and map labels
#   tag, post__read the "Guide" / "Security" badges and "Read it" labels on further-reading cards
#   payrail         the payment-logo strip
SKIP_CLASSES = {'plan-cta', 'cur-sep', 'floatbar', 'skip-link', 'eyebrow', 'grid--regions', 'globe-wrap',
                'map-frame', 'tag', 'post__read', 'payrail', 'plan__cta'}
# Links and labels whose whole text is one of these say nothing without their target.
LINK_LABELS = {'Read it', 'Read more', 'See plans and pricing', 'All guides', 'See all guides'}


def find(n, tag):
    for c in n.children:
        if isinstance(c, Node):
            if c.tag == tag:
                return c
            r = find(c, tag)
            if r:
                return r
    return None


def raw_text(n):
    out = []
    for c in n.children:
        if isinstance(c, str):
            out.append(c)
        elif not skipped(c):
            out.append('\n' if c.tag == 'br' else raw_text(c))
    return ''.join(out)


class Renderer:
    def __init__(self):
        self.blocks, self.buf = [], []

    def flush(self):
        text = ''.join(self.buf)
        self.buf = []
        lines = [WS.sub(' ', l).strip() for l in text.split('\n')]
        lines = [l for l in lines if l]
        if lines:
            self.blocks.append('\n'.join(lines))

    def walk(self, n):
        prev = None                 # the last element rendered, while only markup has followed it
        for c in n.children:
            if isinstance(c, str):
                self.buf.append(c)
                if c.strip():
                    prev = None
            elif not skipped(c):
                # a bold label followed straight by its description span (<b>Title</b><span>Text</span> in link
                # cards) would read "TitleText": separate the two
                if prev is not None and prev.tag in ('b', 'strong') and c.tag in ('span', 'small') \
                        and self.buf and not ''.join(self.buf)[-1:].isspace():
                    self.buf.append(': ')
                self.element(c)
                prev = c

    def element(self, n):
        t = n.tag
        if t == 'br':
            self.buf.append('\n')
        elif t in HEADINGS:
            self.flush()
            txt = inline(n)
            if txt:
                self.blocks.append('#' * HEADINGS[t] + ' ' + txt)
        elif t in ('ul', 'ol'):
            self.flush()
            b = list_block(n, t == 'ol')
            if b:
                self.blocks.append(b)
        elif t == 'table':
            self.flush()
            self.blocks.extend(table_blocks(n))
        elif t == 'details':
            self.flush()
            self.blocks.extend(details_blocks(n))
        elif t == 'pre':
            self.flush()
            code = raw_text(n).strip('\n')
            if code.strip():
                self.blocks.append('```\n' + code + '\n```')
        elif t == 'hr':
            self.flush()
        elif t == 'code':
            txt = inline(n)
            if txt:
                self.buf.append('`' + txt + '`')
        elif t == 'blockquote':
            self.flush()
            for b in render_blocks(n):
                self.blocks.append('\n'.join('> ' + l for l in b.split('\n')))
        elif t in BLOCK:
            self.flush()
            self.walk(n)
            self.flush()
        else:
            self.walk(n)


def render_blocks(n):
    r = Renderer()
    r.walk(n)
    r.flush()
    return r.blocks


def inline(n):
    return WS.sub(' ', ' '.join(render_blocks(n))).strip()


def cell_text(n):
    """A table cell on one line; a <br> inside it becomes '; ' rather than running two phrases together."""
    return '; '.join(WS.sub(' ', l).strip() for b in render_blocks(n) for l in b.split('\n') if l.strip())


def list_block(n, ordered):
    items, i = [], 0
    for li in n.children:
        if not isinstance(li, Node) or li.tag != 'li' or skipped(li):
            continue
        blocks = render_blocks(li)
        if not blocks:
            continue
        i += 1
        prefix = f'{i}. ' if ordered else '- '
        lines = '\n'.join(blocks).split('\n')
        items.append(prefix + lines[0] + ''.join('\n  ' + l for l in lines[1:]))
    return '\n'.join(items)


def table_blocks(n):
    out = []
    cap = find(n, 'caption')
    if cap is not None and not skipped(cap):
        c = inline(cap)
        if c:
            out.append(c)
    head, rows = None, []

    def collect(node, in_head):
        nonlocal head
        for c in node.children:
            if not isinstance(c, Node) or skipped(c):
                continue
            if c.tag in ('thead', 'tbody', 'tfoot'):
                collect(c, c.tag == 'thead')
            elif c.tag == 'tr':
                cells = [(x.tag == 'th', cell_text(x).replace('|', '\\|')) for x in c.children
                         if isinstance(x, Node) and x.tag in ('td', 'th') and not skipped(x)]
                if not cells:
                    continue
                if in_head:
                    head = [x[1] for x in cells]
                else:
                    rows.append(cells)
    collect(n, False)
    if head is None and rows and len(rows[0]) > 1 and all(th for th, _ in rows[0]):
        head = [x[1] for x in rows.pop(0)]
    body = [[x[1] for x in r] for r in rows]
    width = max([len(head or [])] + [len(r) for r in body] + [0])
    if not width:
        return out
    grid = [(head or []) + [''] * (width - len(head or []))] + [r + [''] * (width - len(r)) for r in body]
    # drop columns with no value in any body row (order buttons), and fully empty ones
    keep = [j for j in range(width) if any(row[j] for row in (grid[1:] or grid))]
    if not keep:
        return out
    grid = [[row[j] for j in keep] for row in grid]
    lines = ['| ' + ' | '.join(grid[0]) + ' |', '| ' + ' | '.join('---' for _ in keep) + ' |']
    lines += ['| ' + ' | '.join(r) + ' |' for r in grid[1:]]
    out.append('\n'.join(lines))
    return out


def details_blocks(n):
    q, rest = '', Node('div', {})
    for c in n.children:
        if isinstance(c, Node) and c.tag == 'summary' and not q:
            q = inline(c)
        else:
            rest.children.append(c)
    a = render_blocks(rest)
    if not q:
        return a
    if not a:
        return ['Q: ' + q]
    return ['Q: ' + q + '\nA: ' + a[0]] + a[1:]


def meta(src, pattern):
    m = re.search(pattern, src, re.S | re.I)
    return html.unescape(m.group(1)).strip() if m else ''


def page_updated(src):
    m = re.search(r'<time\b[^>]*\bdata-updated\b[^>]*>', src)
    if m:
        d = re.search(r'datetime="(\d{4}-\d{2}-\d{2})', m.group(0))
        if d:
            return d.group(1)
    for p in (r'"dateModified":\s*"(\d{4}-\d{2}-\d{2})', r'article:modified_time"\s+content="(\d{4}-\d{2}-\d{2})'):
        d = re.search(p, src)
        if d:
            return d.group(1)
    return ''


def sitemap_lastmod():
    out = {}
    for p in glob.glob(os.path.join(ROOT, 'sitemap*.xml')):
        for loc, lm in re.findall(r'<loc>([^<]+)</loc>\s*<lastmod>(\d{4}-\d{2}-\d{2})', read(p)):
            out[loc] = lm
    return out


def guard_rows(text):
    """render.php sets the LAST amount of a "| WordPress hosting | ... |" row (and its sister rows) to the "from" price.
    A row with two or more amounts would lose its last one, so its label goes bold, which that rule does not match."""
    def fix(m):
        return f'| **{m.group(1)}** |{m.group(2)}' if m.group(2).count('\u20b9') > 1 else m.group(0)
    return re.sub(r'^\| (Web & cPanel hosting|(?:Managed )?WordPress hosting|Reseller hosting) \|([^\n]*)', fix, text, flags=re.M)


def twin(slug, src, lastmods):
    title = meta(src, r'<title>(.*?)</title>')
    canonical = meta(src, r'<link rel="canonical" href="([^"]+)"') or f'{SITE}/{slug}.html'
    desc = meta(src, r'<meta name="description" content="([^"]*)"')
    updated = page_updated(src) or lastmods.get(canonical, '')
    a, b = src.find('<main'), src.find('</main>')
    body_html = src[a:b + 7] if a >= 0 and b > a else src
    tree = Tree()
    tree.feed(body_html)
    tree.close()
    blocks = render_blocks(tree.root)
    head = [f'# {title}', '', f'Source: {canonical}']
    if updated:
        head.append(f'Updated: {updated}')
    head.append('')
    if desc:
        head += [f'> {desc}', '']
    head += [f'{TWIN_NOTE} Prices are the Indian-rupee prices shown on the page; if this copy and the page ever differ, the page is current. Index of the site: {SITE}/llms.txt', '']
    return guard_rows('\n'.join(head) + '\n' + '\n\n'.join(blocks) + '\n'), canonical


def add_alternate(path, slug):
    src = read(path)
    href = f'{SITE}/llms/{slug}.txt'
    if f'href="{href}"' in src:
        return
    m = re.search(r'<link rel="canonical" href="[^"]+">[ \t]*(\r?\n)?', src)
    if not m:
        print(f'WARNING: no canonical link in {slug}.html; alternate link not added')
        return
    nl = m.group(1) or '\n'
    line = f'<link rel="alternate" type="text/plain" href="{href}">'
    end = m.end()
    if m.group(1):
        new = src[:end] + line + nl + src[end:]
    else:
        new = src[:end] + nl + line + src[end:]
    write(path, new)


# --------------------------------------------------------------------------- llms-full split

SEC_RE = re.compile(r'^# [^\n]+\n\nSource: (https://bigdomainhost\.in/\S*)', re.M)
TOPICS = [   # (key, label)
    ('hosting', 'Home page, web, WordPress and reseller hosting'),
    ('servers', 'VPS, VDS, dedicated, GPU and game servers, locations'),
    ('city-and-price-pages', 'City pages, Windows and Odoo servers, price index and calculators'),
    ('tally', 'Tally on Cloud'),
    ('company-policies', 'Company, pricing, docs and policies'),
    ('blog', 'Engineering notes'),
    ('guides-a-m', 'Guides A to M'),
    ('guides-n-z', 'Guides N to Z'),
    ('guides-errors', 'Error and troubleshooting guides'),
    ('guides-hindi', 'Hindi guides'),
]
LABEL = dict(TOPICS)
HOSTING = {'index', 'cpanel-hosting', 'wordpress-hosting', 'reseller-hosting', 'development', 'web-hosting',
           'web-hosting-mumbai'}
# Added 20 Dec 2026 in their own part, so full-servers.txt stays one file under 200 KB
CITY_PRICE = {'apps', 'vps-hosting-mumbai', 'vps-hosting-delhi', 'vps-hosting-chennai-bangalore', 'dedicated-server-mumbai',
              'windows-dedicated-server', 'windows-vps-price-india', 'odoo-vps-hosting-india', 'india-vps-server-price-index',
              'vps-price-calculator', 'server-builder'}
COMPANY = {'answers', 'about', 'contact', 'pricing', 'docs', 'terms', 'privacy', 'refund', 'sla', 'aup',
           'cookies', 'dmca', 'disclaimer', 'enquiry', 'blog', 'search'}
ERRORS = re.compile(r'^(\d{3}-|err-|net-err-|dns-probe|this-site-cant|connection-reset|couldnt-open|'
                    r'ssh-connection-refused|error-establishing|ssl-tls-handshake|wordpress-white-screen|'
                    r'wordpress-plugin-not-working|wordpress-japanese)')


def slug_of(url):
    s = url[len(SITE) + 1:]
    s = s[:-5] if s.endswith('.html') else s
    return s.strip('/') or 'index'


def topic_of(slug):
    if slug in HOSTING:
        return 'hosting'
    if slug in CITY_PRICE:
        return 'city-and-price-pages'
    if 'tally' in slug:
        return 'tally'
    if slug.startswith('post-'):
        return 'blog'
    if slug.startswith('guide-'):
        g = slug[6:]
        if re.search(r'kya-h|kaise-', g):
            return 'guides-hindi'
        if ERRORS.match(g):
            return 'guides-errors'
        return 'guides-a-m' if g[:1] <= 'm' else 'guides-n-z'
    if slug in COMPANY:
        return 'company-policies'
    return 'servers'


def sections(text):
    """[(url, section_text)] for every '# title / Source: url' section, trailing '---' separator removed."""
    ms = list(SEC_RE.finditer(text))
    out = []
    for i, m in enumerate(ms):
        sec = text[m.start():ms[i + 1].start() if i + 1 < len(ms) else len(text)].rstrip()
        if sec.endswith('\n---'):
            sec = sec[:-4].rstrip()
        out.append((m.group(1), sec))
    return out, (text[:ms[0].start()] if ms else text)


def fresh_section(url, sec, lastmods):
    """The section rebuilt from the current HTML page, so the full text never keeps old prices or wording.
    Falls back to the stored text when the page is gone."""
    path = os.path.join(ROOT, slug_of(url) + '.html')
    if not os.path.exists(path):
        return sec
    text, canonical = twin(slug_of(url), read(path), lastmods)
    if canonical != url:
        return sec
    text = re.sub(r'\n' + re.escape(TWIN_NOTE) + r'[^\n]*\n', '', text, count=1).rstrip()
    # plan tables that cloud-pricing/render.php refreshes every hour between its own markers: always carried over
    blocks = [m.group(0) for m in re.finditer(r'<!--hosting:md:(\w+)-->\n.*?\n<!--/hosting:md:\1-->', sec, re.S)]
    assert len(blocks) == sec.count('<!--hosting:md:'), f'broken plan table marker in the full text of {url}'
    if blocks:
        text += '\n\n## Plan prices by billing term\n\n' + '\n\n'.join(blocks)
    return text


def split_full():
    full_path = os.path.join(ROOT, 'llms-full.txt')
    full = read(full_path).replace('\r\n', '\n')
    old_parts = sorted(glob.glob(os.path.join(OUT, 'full-*.txt')))
    secs, head = sections(full)
    if INDEX_MARKER in full:
        header = full[:full.index(INDEX_MARKER)].rstrip()
        merged = {}
        for p in old_parts:                         # sections already split out, in part order
            for url, sec in sections(read(p).replace('\r\n', '\n'))[0]:
                merged[url] = sec
        for url, sec in secs:                       # full sections appended to the index since (new guides)
            merged[url] = sec
        all_secs = list(merged.items())
    else:
        header = head.rstrip()
        all_secs = secs
    if not all_secs:
        print('WARNING: llms-full.txt has no sections and no parts; split skipped')
        return []
    lastmods = sitemap_lastmod()
    all_secs = [(u, fresh_section(u, sec, lastmods)) for u, sec in all_secs]
    if len({u for u, _ in all_secs}) != len(all_secs):
        dup = {u for u, _ in all_secs if [x for x, _ in all_secs].count(u) > 1}
        sys.exit(f'ERROR: duplicate sections in llms-full.txt: {sorted(dup)}')
    m = re.search(r'^Updated:[ \t]+(\d{4}-\d{2}-\d{2})', header, re.M)
    updated = m.group(1) if m else ''

    groups = {k: [] for k, _ in TOPICS}
    for url, sec in all_secs:
        groups[topic_of(slug_of(url))].append((url, sec))
    for k in groups:
        if k.startswith('guides-'):
            groups[k].sort(key=lambda x: slug_of(x[0]))

    def part_text(key, label, chunk):
        lines = [f'# Bigdomainhost — full site content: {label}', '',
                 f'> Part of the plain-text copy of bigdomainhost.in, split by topic so that each file stays under 200 KB.',
                 f'> Index of all parts: {SITE}/llms-full.txt. Structured index: {SITE}/llms.txt.',
                 '> Prices exclude 18% GST; servers are billed in 30-day periods.', '']
        if updated:
            lines += [f'Updated: {updated}', '']
        lines += [f'Pages in this file ({len(chunk)}):', ''] + [f'- {u}' for u, _ in chunk] + ['', '']
        return '\n'.join(lines) + '\n\n---\n\n'.join(s for _, s in chunk) + '\n'

    parts = []          # (key, label, chunk)
    for key, label in TOPICS:
        secs_k = groups[key]
        if not secs_k:
            continue
        # fewest parts, filled evenly where that does not need an extra part; never over MAX_PART
        def pack(target):
            chunks, cur = [], []
            for item in secs_k:
                if cur and len(part_text(key, label, cur + [item]).encode()) > target:
                    chunks.append(cur)
                    cur = []
                cur.append(item)
            return chunks + [cur]

        chunks = pack(MAX_PART)
        total = sum(len(s.encode()) for _, s in secs_k)
        for slack in (1.05, 1.1, 1.2, 1.3):
            even = pack(min(MAX_PART, total / len(chunks) * slack + 4000))
            if len(even) == len(chunks):
                chunks = even
                break
        for i, ch in enumerate(chunks, 1):
            if len(chunks) == 1:
                parts.append((key, label, ch))
            else:
                parts.append((f'{key}-{i}', f'{label} (part {i} of {len(chunks)})', ch))

    written = []
    for key, label, ch in parts:
        text = part_text(key, label, ch)
        size = len(text.encode())
        if size > 204_800:
            sys.exit(f'ERROR: llms/full-{key}.txt would be {size} bytes (one page section is too big to fit)')
        path = os.path.join(OUT, f'full-{key}.txt')
        write(path, text)
        written.append((key, label, ch, size))
    keep = {os.path.join(OUT, f'full-{k}.txt') for k, *_ in written}
    for p in old_parts:
        if p not in keep:
            remove(p)

    idx = [header, '',
           f'{INDEX_MARKER} into the files below, each under 200 KB, with the text of every page unchanged.',
           'Fetch the part that covers your question; every part lists the pages it holds.',
           '']
    for key, label, ch, size in written:
        idx += [f'## [{label}]({SITE}/llms/full-{key}.txt)', '',
                f'{len(ch)} pages, {round(size / 1024)} KB.', '']
        idx += [f'- {u}' for u, _ in ch] + ['']
    write(full_path, '\n'.join(idx).rstrip('\n') + '\n')
    return [(f'full-{k}.txt', lab, len(ch)) for k, lab, ch, _ in written]


# --------------------------------------------------------------------------- llms.txt section

def update_llms_txt(twins, parts):
    path = os.path.join(ROOT, 'llms.txt')
    s = read(path).replace('\r\n', '\n')
    labels = {f'{SITE}/': 'Home page'}
    for text, url in re.findall(r'^- \[([^\]]+)\]\((https://bigdomainhost\.in/[^)\s]*)\)', s, re.M):
        if '/llms/' not in url:
            labels.setdefault(url, text)
    lines = [AI_HEAD, '',
             'Plain-text copies for AI assistants and LLM tools, generated from the pages. Each page copy keeps the headings, '
             'tables, lists and FAQs and drops navigation and scripts; prices are the rupee prices shown on the page, and the '
             'hourly price update that refreshes the pages refreshes these copies too.',
             '']
    for slug, canonical in twins:
        label = labels.get(canonical) or labels.get(f'{SITE}/{slug}.html') or slug.replace('-', ' ')
        lines.append(f'- [{label}]({SITE}/llms/{slug}.txt): plain text of {canonical}')
    for name, label, n in parts:
        lines.append(f'- [Full site text: {label}]({SITE}/llms/{name}): {n} pages, full text rebuilt from the current HTML pages')
    block = '\n'.join(lines) + '\n'
    assert '₹' not in block, 'price text in the AI-readable copies section would be rewritten by render.php'
    m = re.search(r'^' + re.escape(AI_HEAD) + r'\n.*?(?=^## |\Z)', s, re.M | re.S)
    if m:
        new = s[:m.start()] + block + ('\n' if m.end() < len(s) else '') + s[m.end():]
    else:
        c = re.search(r'^## Contact\n', s, re.M)
        new = s[:c.start()] + block + '\n' + s[c.start():] if c else s.rstrip('\n') + '\n\n' + block
    write(path, new)


# --------------------------------------------------------------------------- main

def write_htaccess(twins):
    """llms/.htaccess: keep the copies out of search results without hiding them from AI fetchers.

    Each page twin names its HTML page as canonical in an HTTP Link header (Google documents rel="canonical" in the
    HTTP header for non-HTML documents: developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls).
    The llms-full parts have no single HTML page, so they get X-Robots-Tag: noindex
    (developers.google.com/search/docs/crawling-indexing/robots-meta-tag). robots.txt must keep /llms/ crawlable,
    or neither header is ever seen.
    """
    lines = ['# Generated by scripts/make_llm_txt.py. Do not edit by hand.',
             '# Page twins point search engines at their HTML page; the llms-full parts are not indexed.',
             '<IfModule mod_headers.c>',
             '  <Files ~ "^full-[a-z0-9-]+\\.txt$">',
             '    Header set X-Robots-Tag "noindex"',
             '  </Files>']
    for slug, canonical in twins:
        lines += [f'  <Files "{slug}.txt">',
                  f'    Header set Link "<{canonical}>; rel=\\"canonical\\""',
                  '  </Files>']
    lines.append('</IfModule>')
    write(os.path.join(OUT, '.htaccess'), '\n'.join(lines) + '\n')


def twin_slugs():
    slugs = [p for p in CORE_PAGES if os.path.exists(os.path.join(ROOT, p + '.html'))]
    missing = [p for p in CORE_PAGES if p not in slugs]
    if missing:
        print('WARNING: pages not found, no twin:', ', '.join(missing))
    guides = set()
    for g in GUIDE_GLOBS:
        guides.update(os.path.basename(p)[:-5] for p in glob.glob(os.path.join(ROOT, g)))
    return slugs + sorted(guides - set(slugs))


def main():
    lastmods = sitemap_lastmod()
    twins = []
    for slug in twin_slugs():
        path = os.path.join(ROOT, slug + '.html')
        text, canonical = twin(slug, read(path), lastmods)
        write(os.path.join(OUT, slug + '.txt'), text)
        add_alternate(path, slug)
        twins.append((slug, canonical))
    names = {s for s, _ in twins}
    for p in glob.glob(os.path.join(OUT, '*.txt')):           # twins of pages no longer in the list
        b = os.path.basename(p)[:-4]
        if not b.startswith('full-') and b not in names and TWIN_NOTE in read(p):
            remove(p)
    parts = split_full()
    update_llms_txt(twins, parts)
    write_htaccess(twins)
    print(f'{len(twins)} page twins, {len(parts)} llms-full parts; '
          + (f'{len(changes)} file(s) {"would change" if CHECK else "changed"}' if changes else 'no change'))
    for c in changes:
        print('  ' + c)
    if CHECK and changes:
        sys.exit(1)             # deploy.sh stops on this: the copies are out of date


if __name__ == '__main__':
    main()
