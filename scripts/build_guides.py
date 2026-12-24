"""Assemble guide pages from structured JSON drafts, using an existing guide as the template,
and wire them into blog.html, docs.html, feed.xml, search.js, llms.txt, llms-full.txt and sitemap.xml.

Usage: python scripts/build_guides.py <drafts-folder> [--date YYYY-MM-DD]
Each draft needs a "cta" key naming the product band above the footer (a key of "bands" in scripts/cta_bands.json:
vps, vps-app, web, wordpress, windows, dedicated, tally, minecraft, trading, reseller, or a -hi-latin / -hi-deva one).
Guides already in the "pages" map of that file may leave it out.
Idempotent: re-running rebuilds the pages and skips integrations that are already present.
"""
import datetime, glob, html, json, os, re, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public_html')
os.chdir(ROOT)
TEMPLATE = 'guide-cpanel-port-numbers.html'
T_SLUG = 'guide-cpanel-port-numbers'
T_BAND = 'Need cPanel or WHM with the ports already sorted?'   # the template's own CTA band, swapped on every guide
CTA = json.load(open(os.path.join('..', 'scripts', 'cta_bands.json'), encoding='utf8'))

drafts = sys.argv[1]
date = (sys.argv[sys.argv.index('--date') + 1] if '--date' in sys.argv
        else datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=5, minutes=30))).date().isoformat())
d = datetime.date.fromisoformat(date)
DATE_LONG = f"{d.day} {d.strftime('%B %Y')}"
RFC822 = d.strftime('%a, %d %b %Y') + ' 00:00:00 +0530'
esc = lambda s: html.escape(s, quote=True)
esct = lambda s: html.escape(s, quote=False)

tpl = open(TEMPLATE, encoding='utf8').read()
specs = [json.load(open(f, encoding='utf8')) for f in sorted(glob.glob(os.path.join(drafts, '*.json')))]
assert specs, 'no drafts'


def rw(path, fn):
    s = open(path, encoding='utf8').read()
    t = fn(s)
    if t != s:
        open(path, 'w', encoding='utf8', newline='\n').write(t)
        return True
    return False


def swap_band(s, slug, key):
    """Replace the template's cPanel band with the band for this guide's product cluster."""
    key = key or CTA['pages'].get(f'{slug}.html')
    if key == 'keep':
        return s
    assert key in CTA['bands'], f'{slug}: "cta" must be one of {sorted(CTA["bands"])}, got {key!r}'
    old = [b for b in re.findall(r' *<section class="section section--tight">\s*<div class="cta-band reveal">.*?</section>', s, re.S) if T_BAND in b]
    assert len(old) == 1, f'{slug}: expected the template band once, found {len(old)}'
    return s.replace(old[0], CTA['page_html'].get(f'{slug}.html') or CTA['bands'][key]['html'], 1)


def freshen(s):
    """The template page is older than the rest of the site: use today's nav label, company schema wording and email markers."""
    s = re.sub(r'<a href="web-development.html">Web [Dd]evelopment</a>', '<a href="development.html">Development</a>', s)
    s = s.replace('servers from data centres in Mumbai', 'servers from partner data centres in Mumbai')
    s = s.replace('company with data centres in Mumbai', 'company with partner data centres in Mumbai')
    cur = re.search(r'"knowsAbout": \[.*?\]', open('guide-what-is-dns.html', encoding='utf8').read(), re.S).group(0)
    s = re.sub(r'"knowsAbout": \[.*?\]', lambda m: cur, s, count=1, flags=re.S)
    if 'email_off' not in s:   # stops Cloudflare turning mailto links into /cdn-cgi/ URLs that 404 for crawlers
        s = re.sub(r'(<body[^>]*>)', r'\1<!--email_off-->', s, count=1).replace('</body>', '<!--/email_off--></body>')
    return s


def build_page(sp):
    slug = sp['slug']
    url = f'https://bigdomainhost.in/{slug}.html'
    img = f'https://bigdomainhost.in/assets/img/og-{slug}-v3.png'
    s = tpl
    t_title = re.search(r'<title>(.*?)</title>', s).group(1)
    t_desc = re.search(r'<meta name="description" content="([^"]*)"', s).group(1)
    t_kw = re.search(r'<meta name="keywords" content="([^"]*)"', s).group(1)
    # head
    s = s.replace(f'<title>{t_title}</title>', f'<title>{esct(sp["title"])}</title>', 1)
    s = s.replace(f'content="{t_title}"', f'content="{esc(sp["title"])}"')          # og/twitter title + image alt
    s = re.sub(r'(<meta (?:property="og|name="twitter):image:alt" content=")[^"]*', lambda m: m.group(1) + esc(sp['title']), s)
    s = s.replace(f'content="{t_desc}"', f'content="{esc(sp["description"])}"')     # description, og, twitter
    s = s.replace(f'content="{t_kw}"', f'content="{esc(sp["keywords"])}"', 1)
    s = re.sub(r'(<meta property="article:(?:published|modified)_time" content=")[^"]*', r'\g<1>' + date, s)
    s = s.replace(f'og-{T_SLUG}-v3.png', f'og-{slug}-v3.png').replace(f'https://bigdomainhost.in/{T_SLUG}.html', url)
    # JSON-LD
    blocks = re.findall(r'<script type="application/ld\+json">\n?(.*?)</script>', s, re.S)
    for b in blocks:
        j = json.loads(b)
        if '@graph' not in j:
            continue
        for node in j['@graph']:
            t = node.get('@type')
            if t == 'BreadcrumbList':
                node['itemListElement'][2]['name'] = sp['crumb']
                node['itemListElement'][2]['item'] = url
            elif t == 'FAQPage':
                node['mainEntity'] = [{'@type': 'Question', 'name': f['q'],
                                       'acceptedAnswer': {'@type': 'Answer', 'text': f['a']}} for f in sp['faqs']]
            elif t == 'Article':
                node.update({'headline': sp['h1'], 'description': sp['description'], 'url': url,
                             'datePublished': date, 'dateModified': date})
                node['mainEntityOfPage']['@id'] = url
                node['citation'] = [{'@type': 'CreativeWork', 'name': c['name'], 'url': c['url'],
                                     'publisher': {'@type': 'Organization', 'name': c['publisher']}} for c in sp['sources']]
                node['image']['url'] = img
        new = json.dumps(j, ensure_ascii=False, indent=2)
        s = s.replace(b, new + '\n', 1)
    # body: from the breadcrumb nav to the end of the FAQ section
    start = s.index('<nav class="crumbs"')
    faq_start = s.index('<section class="section" id="faq">')
    end = s.index('</section>', faq_start) + len('</section>')
    sources = '\n'.join(f'          <li>{esct(c["publisher"])}: <a href="{esc(c["url"])}" rel="noopener">{esct(c["name"])}</a></li>' for c in sp['sources'])
    further = '\n'.join(f'          <li><a href="{esc(f["href"])}">{esct(f["text"])}</a></li>' for f in sp['further'])
    faqs = '\n'.join(f'      <details><summary>{esct(f["q"])}</summary><p>{esct(f["a"])}</p></details>' for f in sp['faqs'])
    body = f'''<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> <span aria-hidden="true">/</span> <a href="blog.html">Guides</a> <span aria-hidden="true">/</span> <span aria-current="page">{esct(sp["crumb"])}</span></nav>
  <div class="page-head">
    <span class="eyebrow">Guide</span>
    <h1>{esct(sp["h1"])}</h1>
    <p class="sec-lede">{esct(sp["lede"])}</p>
    <p class="short-answer"><strong>Short answer:</strong> {esct(sp["short_answer"])}</p>
    <p class="post__meta" style="margin-top:18px"><time datetime="{date}">{DATE_LONG}</time> <span>·</span> {sp["read_min"]} min read <span>·</span> Bigdomainhost</p>
  </div>

  <section class="section">
    <article class="prose reveal">

{sp["body_html"].strip()}
      <h2 id="sources">Sources (checked <time datetime="{date}">{DATE_LONG}</time>)</h2>
        <ul class="sources">
{sources}
        </ul>
      <nav aria-label="Further reading">
        <h2>Further reading</h2>
        <ul>
{further}
        </ul>
      </nav>
    </article>
  </section>

  <section class="section" id="faq">
    <div class="sec-head reveal">
      <span class="eyebrow">Answers</span>
      <h2 class="sec-title">Frequently asked questions</h2>
      <p class="sec-lede">Still unsure? Call <a href="tel:+917599450220">+91 75994 50220</a> or write to <a href="mailto:support@bigdomainhost.com">support@bigdomainhost.com</a> — a human replies in IST hours.</p>
    </div>
    <div class="faq reveal">
{faqs}
    </div>
  </section>'''
    s = s[:start] + body + s[end:]
    s = swap_band(s, slug, sp.get('cta'))
    leftovers = [k for k in (f'https://bigdomainhost.in/{T_SLUG}.html', f'og-{T_SLUG}-v3.png', t_title, t_desc[:60], T_BAND) if k in s]
    assert not leftovers, f'template leftovers in {slug}: {leftovers}'
    s = freshen(s)
    open(f'{slug}.html', 'w', encoding='utf8', newline='\n').write(s)
    return slug


def to_text(body):
    """Plain-text rendering of body_html for llms-full.txt."""
    t = body
    t = re.sub(r'<pre><code>(.*?)</code></pre>', lambda m: '\n' + html.unescape(m.group(1)).strip() + '\n', t, flags=re.S)
    t = re.sub(r'<h2[^>]*>(.*?)</h2>', r'\n## \1\n', t, flags=re.S)
    t = re.sub(r'<h3[^>]*>(.*?)</h3>', r'\n### \1\n', t, flags=re.S)
    t = re.sub(r'<tr>(.*?)</tr>', lambda m: ' | '.join(re.sub('<[^>]+>', '', c).strip() for c in re.findall(r'<t[hd][^>]*>(.*?)</t[hd]>', m.group(1), re.S)) + '\n', t, flags=re.S)
    t = re.sub(r'<li[^>]*>', '- ', t)
    t = re.sub(r'</(p|li|ul|ol|div|table|thead|tbody)>', '\n', t)
    t = re.sub(r'<[^>]+>', '', t)
    t = html.unescape(t)
    t = re.sub(r'[ \t]+\n', '\n', t)
    return re.sub(r'\n{3,}', '\n\n', t).strip()


built = [build_page(sp) for sp in specs]
print('built', built)
by = {sp['slug']: sp for sp in specs}

# blog.html: ItemList entries + post cards (inserted before the first existing card)
def blog(s):
    for sp in specs:
        url = f'https://bigdomainhost.in/{sp["slug"]}.html'
        if f'href="{sp["slug"]}.html"' in s:
            continue
        item = ('        {\n          "@type": "ListItem",\n          "position": 0,\n          "url": "%s",\n          "name": %s\n        },\n'
                % (url, json.dumps(sp['h1'], ensure_ascii=False)))
        a = '      "itemListElement": [\n'
        s = s.replace(a, a + item, 1)
        card = ('      <a class="post" href="%s.html">\n        <div class="post__meta"><span class="tag">Guide</span><span>%s min read</span></div>\n'
                '        <h3>%s</h3>\n        <p>%s</p>\n        <span class="post__read">Read the guide <span aria-hidden="true">→</span></span>\n      </a>\n'
                % (sp['slug'], sp['read_min'], esct(sp['h1']), esct(sp['lede'])))
        first = s.index('      <a class="post')
        s = s[:first] + card + s[first:]
    n = iter(range(1, 1000))
    # Number only the ItemList entries (they carry "url"); BreadcrumbList items keep 1, 2.
    s = re.sub(r'("@type": "ListItem",\n\s*"position": )\d+(?=,\n\s*"url")', lambda m: m.group(1) + str(next(n)), s)
    count = len(re.findall(r'"@type": "ListItem",\n\s*"position": \d+,\n\s*"url"', s))
    s = re.sub(r'("numberOfItems": )\d+', lambda m: m.group(1) + str(count), s, count=1)
    return s
print('blog', rw('blog.html', blog))

# docs.html: a Troubleshooting section before "Getting help"
def docs(s):
    if 'id="troubleshooting"' in s:
        return s
    a = '        <h2 id="support">Getting help</h2>'
    assert a in s
    items = '\n'.join(f'          <li><a href="{sp["slug"]}.html">{esct(sp["search_title"])}</a>: {esct(sp["search_desc"])}</li>' for sp in specs)
    sec = ('        <h2 id="troubleshooting">Troubleshooting guides</h2>\n        <p>Step-by-step fixes for the errors people ask us about most, with the commands to find the cause:</p>\n'
           f'        <ul>\n{items}\n        </ul>\n\n')
    return s.replace(a, sec + a, 1)
print('docs', rw('docs.html', docs))

# feed.xml
def feed(s):
    for sp in specs:
        url = f'https://bigdomainhost.in/{sp["slug"]}.html'
        if url in s:
            continue
        item = (f'<item>\n<title>{esct(sp["h1"])}</title>\n<link>{url}</link>\n<guid isPermaLink="true">{url}</guid>\n'
                f'<pubDate>{RFC822}</pubDate>\n<description>{esct(sp["description"])}</description>\n</item>\n')
        i = s.index('<item>')
        s = s[:i] + item + s[i:]
    return re.sub(r'<lastBuildDate>[^<]*</lastBuildDate>', f'<lastBuildDate>{RFC822}</lastBuildDate>', s)
print('feed', rw('feed.xml', feed))

# search.js
def search(s):
    a = "  { title: 'What is cPanel?'"
    assert a in s
    add = ''
    for sp in specs:
        if f"href: '{sp['slug']}.html'" in s:
            continue
        q = lambda x: x.replace('\\', '\\\\').replace("'", "\\'")
        add += (f"  {{ title: '{q(sp['search_title'])}', desc: '{q(sp['search_desc'])}', kind: 'Guide', href: '{sp['slug']}.html', "
                f"keys: '{q(sp['search_keys'])}' }},\n")
    return s.replace(a, add + a, 1)
print('search', rw('assets/js/search.js', search))

# llms.txt: under ## Guides, before "## Engineering notes"
def llms(s):
    a = '\n## Engineering notes'
    add = ''
    for sp in specs:
        url = f'https://bigdomainhost.in/{sp["slug"]}.html'
        if url in s:
            continue
        add += f'- [{sp["search_title"]}]({url}): {sp["llms_line"]}\n'
    if not add:
        return s
    i = s.index(a)
    return s[:i].rstrip('\n') + '\n' + add + s[i:]
print('llms', rw('llms.txt', llms))

# llms-full.txt: one section per guide, before "# What is cPanel"
def full(s):
    # Since 25 Nov 2026 llms-full.txt is an index and the page text lives in llms/full-*.txt
    # (scripts/make_llm_txt.py). A new guide is appended to llms-full.txt; make_llm_txt.py moves it into its part.
    have = s + ''.join(open(p, encoding='utf8').read() for p in sorted(glob.glob('llms/full-*.txt')))
    for sp in specs:
        url = f'https://bigdomainhost.in/{sp["slug"]}.html'
        if f'Source: {url}' in have:
            continue
        faqs = '\n\n'.join(f'{f["q"]}\n{f["a"]}' for f in sp['faqs'])
        srcs = '\n'.join(f'- {c["publisher"]}: {c["name"]} ({c["url"]})' for c in sp['sources'])
        sec = (f'# {sp["title"]}\n\nSource: {url}\n\n{sp["h1"]}\n\n{sp["lede"]}\n\nShort answer: {sp["short_answer"]}\n\n'
               f'{to_text(sp["body_html"])}\n\n## Sources\n{srcs}\n\n## Frequently asked questions\n\n{faqs}\n\n---\n\n')
        i = s.find('\n# What Is cPanel') + 1
        s = s[:i] + sec + s[i:] if i else s.rstrip('\n') + '\n\n' + sec
    return s
print('llms-full', rw('llms-full.txt', full))

# sitemap.xml
def sitemap(s):
    for sp in specs:
        url = f'https://bigdomainhost.in/{sp["slug"]}.html'
        if url in s:
            continue
        a = '</urlset>'
        s = s.replace(a, f'  <url>\n    <loc>{url}</loc>\n    <lastmod>{date}</lastmod>\n    </url>\n{a}', 1)
    for p in ('blog.html', 'docs.html'):
        s = re.sub(r'(<loc>https://bigdomainhost.in/%s</loc>\s*<lastmod>)[^<]+' % re.escape(p), r'\g<1>' + date, s)
    return s
print('sitemap', rw('sitemap.xml', sitemap))
