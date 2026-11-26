"""Mark guides and engineering posts as meant for English speakers everywhere, not only in India.

Usage: python -I scripts/set_hreflang_en.py            # apply (idempotent)
       python -I scripts/set_hreflang_en.py --check    # exit 1 if any page still needs it (used by deploy.sh)

Why: since 25 Nov 2026 the site is on bigdomainhost.in. Google treats .in as an India-targeted domain, and
every page also declared only hreflang="en-in". Product pages are for Indian customers, so they keep that.
Guides (guide-*.html) and posts (post-*.html) answer generic technical questions and get search visits from
the US, Europe and elsewhere, so they also declare hreflang="en" for the same URL. For a Hindi guide paired
with an English one, the English alternate gets "en" as well.
"""
import glob, os, re, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public_html')
CHECK = '--check' in sys.argv
EN_IN = re.compile(r'<link rel="alternate" hreflang="en-in" href="([^"]+)">\n')

todo = []
for path in sorted(glob.glob(os.path.join(ROOT, 'guide-*.html')) + glob.glob(os.path.join(ROOT, 'post-*.html'))):
    s = open(path, encoding='utf8').read()
    m = EN_IN.search(s)
    if not m:
        continue                      # Hindi-only guide with no English twin: nothing to add
    line = f'<link rel="alternate" hreflang="en" href="{m.group(1)}">\n'
    if line in s:
        continue
    todo.append(os.path.basename(path))
    if not CHECK:
        s = s[:m.end()] + line + s[m.end():]
        open(path, 'w', encoding='utf8', newline='\n').write(s)

if CHECK:
    if todo:
        print('hreflang="en" missing on', len(todo), 'pages, e.g.', ', '.join(todo[:5]))
        sys.exit(1)
    print('hreflang en: ok')
else:
    print('hreflang="en" added to', len(todo), 'pages')
