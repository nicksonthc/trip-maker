"""Smaller islands, beaches, hills and parks around Malaysia -> .cache/wiki-near-<cc>.json (Wikidata, CC0)"""
import json, os, urllib.request, urllib.parse, time
from concurrent.futures import ThreadPoolExecutor
D = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), '.cache')
K = dict(Q23442='island', Q8502='mountain', Q8072='mountain', Q46169='park', Q23397='lake', Q40080='beach', Q34038='waterfall', Q1081138='hill', Q194195='themepark', Q2416723='themepark', Q1070990='hill', Q54050='hill')
C = dict(MY=('Q833', 2), TH=('Q869', 7), ID=('Q252', 9), SG=('Q334', 4), VN=('Q881', 8), PH=('Q928', 9))
def run(cc):
    q = 'SELECT ?i ?k ?en ?zh ?ms ?p ?n WHERE { VALUES ?k {%s} ?i wdt:P17 wd:%s; wdt:P31 ?k; wikibase:sitelinks ?n; wdt:P625 ?p. FILTER(?n>=%d) ?i rdfs:label ?en. FILTER(lang(?en)="en") OPTIONAL{?i rdfs:label ?zh. FILTER(lang(?zh)="zh")} OPTIONAL{?i rdfs:label ?ms. FILTER(lang(?ms)="ms")} }' % (' '.join('wd:' + k for k in K), *C[cc])
    for a in range(2):
        try: r = json.load(urllib.request.urlopen(urllib.request.Request('https://query.wikidata.org/sparql?format=json&query=' + urllib.parse.quote(q), headers={'User-Agent': 'place-list-builder/1.0'}), timeout=50)); break
        except Exception as e: print(cc, e, flush=True); time.sleep(3)
    else: return
    o = {}
    for b in r['results']['bindings']:
        g = lambda x: b.get(x, {}).get('value', ''); p = g('p')
        if p.startswith('Point'): lo, la = p[6:-1].split(' '); o.setdefault(g('i'), dict(en=g('en'), zh=g('zh'), ms=g('ms'), la=round(float(la), 4), lo=round(float(lo), 4), cc=cc, n=int(g('n')), k=K[g('k').split('/')[-1]]))
    json.dump(list(o.values()), open(f'{D}/wiki-near-{cc}.json', 'w'), ensure_ascii=False); print(cc, len(o), flush=True)
with ThreadPoolExecutor(3) as ex: list(ex.map(run, C))
