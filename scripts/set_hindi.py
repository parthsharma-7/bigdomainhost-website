"""Mark built guide pages as Hindi, matching guide-website-kaise-banaye.html.

Usage: python scripts/set_hindi.py guide-a.html guide-b.html
Run after build_guides.py (which builds every page from the English template). Idempotent.
Sets <html lang="hi">, hreflang hi-in, og:locale hi_IN and the Article node's inLanguage.
"""
import os, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public_html')
os.chdir(ROOT)
for f in sys.argv[1:]:
    s = open(f, encoding='utf8').read()
    t = s.replace('<html lang="en-IN">', '<html lang="hi">', 1)
    t = t.replace('<link rel="alternate" hreflang="en-in"', '<link rel="alternate" hreflang="hi-in"', 1)
    t = t.replace('<meta property="og:locale" content="en_IN">', '<meta property="og:locale" content="hi_IN">', 1)
    # The first inLanguage belongs to the WebSite node and stays en-IN; the Article node is the last one.
    i = t.rfind('"inLanguage": "en-IN"')
    if i > t.find('"@type": "Article"') > 0:
        t = t[:i] + '"inLanguage": "hi-IN"' + t[i + len('"inLanguage": "en-IN"'):]
    for need in ('<html lang="hi">', 'hreflang="hi-in"', 'content="hi_IN"', '"inLanguage": "hi-IN"'):
        assert need in t, f'{f}: {need} not set'
    if t != s:
        open(f, 'w', encoding='utf8', newline='\n').write(t)
    print(f, 'hindi' if t != s else 'already hindi')
