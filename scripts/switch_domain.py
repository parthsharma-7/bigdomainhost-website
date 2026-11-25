"""Switch the website's own domain from bigdomainhost.com to bigdomainhost.in.

Usage:
  python scripts/switch_domain.py            # dry run: report what would change
  python scripts/switch_domain.py --apply    # rewrite the files in place

What changes:
- every URL of the website (https/http, with or without www) -> https://bigdomainhost.in
  (canonicals, og:url, hreflang, JSON-LD, sitemap, feed, robots, llms*.txt, absolute links)
- bare mentions of the website "bigdomainhost.com" -> "bigdomainhost.in"
- "Bigdomainhost (bigdomainhost.com)" -> "Bigdomainhost (bigdomainhost.in, formerly bigdomainhost.com)"
- Organization alternateName keeps "bigdomainhost.com" next to the new "bigdomainhost.in"
- the scripts that build pages, audit them, render prices and draw share cards

What stays on .com (never touched): e-mail addresses (support@...), and every subdomain
(cloud., api., bom1., ns1., ns2., spf.), because mail, the panel and the backend stay there.
Run brand/make_og_cards.py afterwards to redraw the cards' footer, then deploy.
"""
import glob, os, re, sys

REPO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
APPLY = '--apply' in sys.argv
OLD, NEW = 'bigdomainhost.com', 'bigdomainhost.in'

FILES = sorted(set(
    glob.glob(os.path.join(REPO, 'public_html', '*.html'))
    + glob.glob(os.path.join(REPO, 'public_html', '*.xml'))
    + glob.glob(os.path.join(REPO, 'public_html', '*.txt'))
    + [os.path.join(REPO, p) for p in (
        'public_html/assets/js/search.js', 'public_html/assets/js/main.js',
        'public_html/stats/index.php',
        'scripts/build_guides.py', 'scripts/set_hindi.py', 'scripts/audit_pages.py',
        'brand/make_og_cards.py', 'cloud-pricing/render.php')]
))
# Exact phrases kept as they are (they are about the .com name itself).
KEEP = [
    'The bigdomainhost.com domain name is older',
    'formerly bigdomainhost.com',
]
URL_RE = re.compile(r'(?<![\w.@-])https?://(?:www\.)?bigdomainhost\.com(?![\w-])')
BARE_RE = re.compile(r'(?<![\w.@/-])bigdomainhost\.com(?![\w-])')
SKIP_IN_FILE = {
    # enquiry.php keeps sending from support@bigdomainhost.com; only its links move (handled by hand).
}


def convert(s):
    n = {}
    s2 = s.replace('Bigdomainhost (bigdomainhost.com)', 'Bigdomainhost (bigdomainhost.in, formerly bigdomainhost.com)')
    n['formerly'] = s.count('Bigdomainhost (bigdomainhost.com)')
    # Organization alternateName list: add .in, keep .com.
    alt_old = '        "bigdomainhost.com"\n      ],'
    alt_new = '        "bigdomainhost.in",\n        "bigdomainhost.com"\n      ],'
    # Idempotent: only add .in where it isn't already listed.
    n['alternateName-list'] = s2.count(alt_old) - s2.count(alt_new)
    s2 = s2.replace(alt_new, '\0ALTDONE\0').replace(alt_old, alt_new).replace('\0ALTDONE\0', alt_new)
    s2, n['url'] = URL_RE.subn('https://' + NEW, s2)
    # Google Translate proxy host for the Hindi guides' "Translate to English" links.
    n['translate.goog'] = s2.count('bigdomainhost-com.translate.goog')
    s2 = s2.replace('bigdomainhost-com.translate.goog', 'bigdomainhost-in.translate.goog')
    # Regex-escaped form used in scripts (audit_pages.py).
    n['escaped'] = s2.count('bigdomainhost\\.com/')
    s2 = s2.replace('https://bigdomainhost\\.com/', 'https://bigdomainhost\\.in/')
    # Protect the kept phrases, then swap the remaining bare names.
    marks = {}
    for i, k in enumerate(KEEP + ['"bigdomainhost.in",\n        "bigdomainhost.com"']):
        m = f'\0KEEP{i}\0'
        marks[m] = k
        s2 = s2.replace(k, m)
    s2, n['bare'] = BARE_RE.subn(NEW, s2)
    for m, k in marks.items():
        s2 = s2.replace(m, k)
    return s2, n


total, changed = {}, 0
for f in FILES:
    if not os.path.exists(f):
        continue
    s = open(f, encoding='utf8').read()
    t, n = convert(s)
    for k, v in n.items():
        total[k] = total.get(k, 0) + v
    if t != s:
        changed += 1
        if APPLY:
            open(f, 'w', encoding='utf8', newline='').write(t)
    left = re.findall(r'.{0,30}(?<![\w.@-])bigdomainhost\.com.{0,20}', t)
    left = [l for l in left if not any(k in l for k in ('formerly bigdomainhost.com', 'domain name is older', '"bigdomainhost.com"'))]
    if left:
        print('LEFT in', os.path.relpath(f, REPO), left[:3])
print('apply' if APPLY else 'dry run', '| files changed:', changed, '| counts:', total)
