"""Mark built guide pages as Hindi, matching guide-website-kaise-banaye.html.

Usage: python scripts/set_hindi.py guide-a.html guide-b.html
Run after build_guides.py (which builds every page from the English template). Idempotent.
Sets <html lang="hi">, hreflang hi-in, og:locale hi_IN and the Article node's inLanguage.

Also adds the language bar under the breadcrumb:
- "Read in English" to the matching English guide when EN_PAIRS lists one, with hreflang
  hi-in / en-in / x-default on both pages and a "हिंदी में पढ़ें" bar on the English guide;
- otherwise "Translate to English", which opens the page through Google Translate (nofollow).
To switch a guide to "Read in English" later, add its pair to EN_PAIRS and re-run on it.
"""
import os, re, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public_html')
os.chdir(ROOT)
SITE = 'https://bigdomainhost.in/'
# Hindi guide -> English guide on the same topic (true counterparts only, not merely related articles).
EN_PAIRS = {
    'guide-vps-server-kya-hai.html': 'guide-what-is-vps.html',
    'guide-web-server-kya-hai.html': 'guide-what-is-web-server.html',
    'guide-proxy-server-kya-hai.html': 'guide-what-is-proxy-server.html',
    'guide-dns-kya-hai.html': 'guide-what-is-dns.html',
    'guide-server-kya-hai.html': 'guide-what-is-a-server.html',
    'guide-dedicated-server-kya-hai.html': 'guide-what-is-bare-metal-server.html',
    'guide-cpanel-kya-hai.html': 'guide-what-is-cpanel.html',
    'guide-ssh-kaise-kare.html': 'guide-how-to-ssh-into-server.html',
    'guide-404-error-kya-hai.html': 'guide-404-not-found.html',
    'guide-this-site-cant-be-reached-hindi.html': 'guide-this-site-cant-be-reached.html',
}
ARROW = '<span aria-hidden="true">→</span>'
BAR_RE = re.compile(r'<div class="lang-bar">.*?</div>\n', re.S)
CRUMBS_RE = re.compile(r'<nav class="crumbs"[^>]*>.*?</nav>\n', re.S)
ALT_RE = re.compile(r'<link rel="alternate" hreflang="[^"]+" href="[^"]*">\n')


def hindi_bar(f):
    en = EN_PAIRS.get(f)
    if en:
        link = f'<a class="lang-bar__btn" href="{en}" hreflang="en" lang="en">Read in English {ARROW}</a>'
    else:
        url = f'https://bigdomainhost-in.translate.goog/{f}?_x_tr_sl=hi&amp;_x_tr_tl=en&amp;_x_tr_hl=en'
        link = (f'<a class="lang-bar__btn" href="{url}" rel="nofollow noopener" target="_blank" lang="en">'
                f'Translate to English {ARROW}</a>')
    hint = 'अंग्रेज़ी में पढ़ें' if en else 'अंग्रेज़ी में अनुवाद करें'
    # On Google's translated copy (*.translate.goog) our button has done its job, and the owner wants
    # Google's white toolbar (iframe#gt-nvframe, which also pushes the page down) hidden too. This must be
    # inline: the proxy blocks our cross-origin module scripts, so main.js never runs there.
    hide = '' if en else (
        "<script>if(/\\.translate\\.goog$/.test(location.hostname)){var s=document.createElement('style');"
        "s.textContent='#gt-nvframe,.lang-bar{display:none!important}body{margin-top:0!important;top:0!important}';"
        "document.head.appendChild(s)}</script>")
    return f'<div class="lang-bar">{link}<span class="lang-bar__hint" lang="hi">{hint}</span>{hide}</div>\n'


def english_bar(hi):
    return (f'<div class="lang-bar"><a class="lang-bar__btn" href="{hi}" hreflang="hi" lang="hi">हिंदी में पढ़ें {ARROW}</a>'
            f'<span class="lang-bar__hint">Read in Hindi</span></div>\n')


def put_bar(t, block):
    t = BAR_RE.sub('', t)
    m = CRUMBS_RE.search(t)
    assert m, 'no breadcrumb'
    return t[:m.end()] + block + t[m.end():]


def alternates(t, hi, en):
    """hreflang en-in, hi-in and x-default (the English page) for both pages of a pair."""
    t = ALT_RE.sub('', t)
    links = (f'<link rel="alternate" hreflang="en-in" href="{SITE}{en}">\n'
             f'<link rel="alternate" hreflang="en" href="{SITE}{en}">\n'   # English readers anywhere (set_hreflang_en.py)
             f'<link rel="alternate" hreflang="hi-in" href="{SITE}{hi}">\n'
             f'<link rel="alternate" hreflang="x-default" href="{SITE}{en}">\n')
    i = t.index('<link rel="alternate" type="application/rss+xml"')
    return t[:i] + links + t[i:]


def save(f, s, t, done, same):
    if t != s:
        open(f, 'w', encoding='utf8', newline='\n').write(t)
    print(f, done if t != s else same)


for f in sys.argv[1:]:
    s = open(f, encoding='utf8').read()
    t = s.replace('<html lang="en-IN">', '<html lang="hi">', 1)
    t = t.replace('<link rel="alternate" hreflang="en-in"', '<link rel="alternate" hreflang="hi-in"', 1)
    t = t.replace('<meta property="og:locale" content="en_IN">', '<meta property="og:locale" content="hi_IN">', 1)
    # The first inLanguage belongs to the WebSite node and stays en-IN; the Article node is the last one.
    i = t.rfind('"inLanguage": "en-IN"')
    if i > t.find('"@type": "Article"') > 0:
        t = t[:i] + '"inLanguage": "hi-IN"' + t[i + len('"inLanguage": "en-IN"'):]
    t = put_bar(t, hindi_bar(f))
    en = EN_PAIRS.get(f)
    if en:
        t = alternates(t, f, en)
        e = open(en, encoding='utf8').read()
        save(en, e, put_bar(alternates(e, f, en), english_bar(f)), 'hindi link added', 'hindi link already there')
    for need in ('<html lang="hi">', 'hreflang="hi-in"', 'content="hi_IN"', '"inLanguage": "hi-IN"', 'class="lang-bar"'):
        assert need in t, f'{f}: {need} not set'
    save(f, s, t, 'hindi', 'already hindi')
