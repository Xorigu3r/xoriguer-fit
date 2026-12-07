"""Llista els textos en català de l'app que encara no tenen traducció a js/idioma.js.
Ús: python eines/claus_idioma.py"""
import re, os, json, sys
sys.stdout.reconfigure(encoding="utf-8")
from html.parser import HTMLParser
ARREL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
llegeix = lambda f: open(os.path.join(ARREL, f), encoding='utf-8').read()
claus = []
def af(t):
    t = t.strip()
    if t and t not in claus and re.search('[A-Za-zÀ-ÿ]', t):
        claus.append(t)
class P(HTMLParser):
    def __init__(s):
        super().__init__(); s.pila = []; s.salta = 0
    def handle_starttag(s, tag, attrs):
        a = dict(attrs)
        sk = tag in ('script', 'style', 'svg') or 'data-t' in a
        if sk: s.salta += 1
        s.pila.append((tag, sk))
        for k in ('placeholder', 'title', 'aria-label'):
            if k in a: af(a[k])
    def handle_endtag(s, tag):
        while s.pila:
            t, sk = s.pila.pop()
            if sk: s.salta -= 1
            if t == tag: break
    def handle_data(s, d):
        if not s.salta: af(d)
body = llegeix('index.html')
P().feed(body[body.index('<body'):])
js = llegeix('js/app.js')
i = 0
while True:
    i = js.find("T('", i)
    if i < 0: break
    j = i + 3; t = ''
    while js[j] != "'":
        if js[j] == chr(92): t += js[j + 1]; j += 2
        else: t += js[j]; j += 1
    af(t); i = j
for m in re.finditer("k: '([^']+)'", llegeix('js/analisi.js')):
    af(m.group(1))
idi = llegeix('js/idioma.js') if os.path.exists(os.path.join(ARREL, 'js/idioma.js')) else ''
falten = [c for c in claus if json.dumps(c, ensure_ascii=False) + ':' not in idi]
print('\n'.join(falten))
print('--', len(claus), 'textos,', len(falten), 'sense traduir')
