"""Rebuild assets/css/app.min.css and assets/js/main.min.js from the readable sources,
and point every page at them with a content-hash ?v= so caches refresh.
Edit app.css / main.js, then run:  python scripts/minify.py   (needs: pip install rcssmin rjsmin)"""
import glob, hashlib, os, re
import rcssmin, rjsmin
root = os.path.join(os.path.dirname(__file__), '..', 'public_html')
os.chdir(root)
mc = rcssmin.cssmin(open('assets/css/app.css', encoding='utf8').read())
mj = rjsmin.jsmin(open('assets/js/main.js', encoding='utf8').read())
open('assets/css/app.min.css', 'w', encoding='utf8', newline='\n').write(mc)
open('assets/js/main.min.js', 'w', encoding='utf8', newline='\n').write(mj)
hc = hashlib.md5(mc.encode()).hexdigest()[:8]
hj = hashlib.md5(mj.encode()).hexdigest()[:8]
for f in glob.glob('*.html'):
    s = open(f, encoding='utf8').read()
    t = re.sub(r'assets/css/app(?:\.min)?\.css(?:\?v=[0-9a-f]+)?', 'assets/css/app.min.css?v=' + hc, s)
    t = re.sub(r'assets/js/main(?:\.min)?\.js(?:\?v=[0-9a-f]+)?', 'assets/js/main.min.js?v=' + hj, t)
    if t != s:
        open(f, 'w', encoding='utf8', newline='\n').write(t)
print('app.min.css', hc, 'main.min.js', hj)
