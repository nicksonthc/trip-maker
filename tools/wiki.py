"""Islands, mountains, parks, lakes and sights that a list of cities misses, from Wikidata (CC0) -> .cache/wiki-<kind>.json"""
import json, sys, os, urllib.request, urllib.parse, time
from concurrent.futures import ThreadPoolExecutor
D = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), '.cache')
K = {'island': ('Q23442 Q207326 Q33837', 22), 'mountain': ('Q8502 Q8072 Q169358 Q674775', 28), 'park': ('Q46169', 16), 'lake': ('Q23397 Q3215290', 34), 'beach': ('Q40080', 5), 'waterfall': ('Q34038', 16), 'heritage': ('Q839954', 34), 'glacier': ('Q35666', 22), 'desert': ('Q8514', 32), 'themepark': ('Q194195 Q2416723', 14), 'hill': ('Q1081138 Q1070990', 8), 'temple': ('Q44539 Q5393308 Q842402', 26), 'region': ('Q5107 Q82794', 9999)}
def run(k):
    c, n = K[k]
    if n > 9000: return
    q = 'SELECT ?i ?en ?zh ?ms ?p ?cc ?n WHERE { VALUES ?k {%s} ?i wdt:P31 ?k; wikibase:sitelinks ?n; wdt:P625 ?p. FILTER(?n>=%d) OPTIONAL{?i wdt:P17 ?co. ?co wdt:P297 ?cc} ?i rdfs:label ?en. FILTER(lang(?en)="en") OPTIONAL{?i rdfs:label ?zh. FILTER(lang(?zh)="zh")} OPTIONAL{?i rdfs:label ?ms. FILTER(lang(?ms)="ms")} }' % (' '.join('wd:' + x for x in c.split()), n)
    for a in range(3):
        try:
            r = json.load(urllib.request.urlopen(urllib.request.Request('https://query.wikidata.org/sparql?format=json&query=' + urllib.parse.quote(q), headers={'User-Agent': 'place-list-builder/1.0'}), timeout=75)); break
        except Exception as e: print(k, e, flush=True); time.sleep(4 + 4 * a)
    else: return
    o = {}
    for b in r['results']['bindings']:
        g = lambda x: b.get(x, {}).get('value', ''); lo, la = g('p')[6:-1].split(' ') if g('p').startswith('Point') else (None, None)
        if lo: o.setdefault(g('i'), dict(en=g('en'), zh=g('zh'), ms=g('ms'), la=round(float(la), 4), lo=round(float(lo), 4), cc=g('cc'), n=int(g('n')), k=k))
    json.dump(list(o.values()), open(f'{D}/wiki-{k}.json', 'w'), ensure_ascii=False); print(k, len(o), flush=True)
with ThreadPoolExecutor(3) as ex: list(ex.map(run, sys.argv[1:] or K))
