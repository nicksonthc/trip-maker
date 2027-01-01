"""All searchable places -> data/places.txt (GeoNames CC BY 4.0, Wikidata CC0). usage: places.py <folder with cities5000.txt, countryInfo.txt, admin1CodesASCII.txt>"""
import sys, json, glob, os, re, math, unicodedata, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); G = sys.argv[1]; M = np.load(R + '/.cache/world-m.npy'); N = M.shape[0]
def coast(la, lo):
    x = int((lo + 180) / 360 * N); y = int((.5 - math.asinh(math.tan(math.radians(max(-84, min(84, la))))) / (2 * math.pi)) * N); q = M[max(0, y-1):y+2, max(0, x-1):x+2]; return bool(q.size and q.min() < -3)
flat = lambda s: ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c)).replace('ø', 'o').replace('Ø', 'O').replace('ł', 'l').replace('Ł', 'L').replace('đ', 'd').replace('Đ', 'D').replace('ß', 'ss').lower()
han = lambda s: re.fullmatch(r'[\u4e00-\u9fff]{2,7}', s)
C = {}; order = []
for l in open(G + '/countryInfo.txt', encoding='utf8'):
    if l[0] != '#' and len(f := l.rstrip('\n').split('\t')) > 8 and f[0]: C[f[0]] = f[4]
A = {}
for l in open(G + '/admin1CodesASCII.txt', encoding='utf8'): f = l.rstrip('\n').split('\t'); A[f[0]] = f[1]
used, rows, seen = {}, [], {}
def add(name, cc, la, lo, kind, rank, alts, reg=''):
    key = (flat(name), round(la * 2), round(lo * 2))
    if key in seen: return
    seen[key] = 1; al = []
    for a in alts:
        if a and flat(a) != flat(name) and a not in al: al.append(a)
    if reg and flat(reg) != flat(name): reg = used.setdefault(reg, len(used))
    else: reg = ''
    rows.append((rank, '\t'.join([name, cc, f'{la:.3f}'.rstrip('0').rstrip('.'), f'{lo:.3f}'.rstrip('0').rstrip('.'), kind, str(reg), '|'.join(al)])))
X = [('Penang', 'MY', 5.405, 100.29, 'c', '檳城|槟城|George Town|Pulau Pinang'), ('Perhentian Islands', 'MY', 5.917, 102.74, 'i', '停泊岛|Pulau Perhentian'), ('Cameron Highlands', 'MY', 4.47, 101.38, 'e', '金马仑高原'), ('Genting Highlands', 'MY', 3.424, 101.793, 'f', '云顶高原'), ('Taman Negara', 'MY', 4.385, 102.40, 'p', '大汉山国家公园'), ('Desaru', 'MY', 1.55, 104.26, 'b', '迪沙鲁'), ('Kundasang', 'MY', 5.99, 116.576, 'm', '昆达山'), ('Bali', 'ID', -8.65, 115.216, 'T', '巴厘岛|峇里岛|Denpasar'), ('Gili Trawangan', 'ID', -8.35, 116.04, 'i', ''), ('Nusa Penida', 'ID', -8.73, 115.54, 'i', '佩尼达岛'), ('Labuan Bajo', 'ID', -8.496, 119.888, 'b', '纳闽巴霍'), ('Raja Ampat', 'ID', -0.5, 130.6, 'i', '四王群岛'), ('Ha Long Bay', 'VN', 20.91, 107.13, 'i', '下龙湾'), ('Hokkaido', 'JP', 43.06, 141.35, 'c', '北海道|Sapporo'), ('Cappadocia', 'TR', 38.643, 34.829, 'h', '卡帕多奇亚'), ('Jiuzhaigou', 'CN', 33.2, 103.9, 'l', '九寨沟'), ('Zhangjiajie Forest Park', 'CN', 29.325, 110.434, 'm', '张家界|Wulingyuan'), ('Lapland', 'FI', 66.543, 25.847, 'g', '拉普兰|Rovaniemi|Santa Claus Village'), ('Tuscany', 'IT', 43.318, 11.331, 'e', '托斯卡纳|Siena'), ('Milford Sound', 'NZ', -44.67, 167.925, 'l', '米尔福德峡湾'), ('Okinawa', 'JP', 26.212, 127.68, 'b', '冲绳|Naha'), ('Kruger National Park', 'ZA', -24.99, 31.59, 'p', ''), ('Koh Lipe', 'TH', 6.489, 99.304, 'i', '丽贝岛'), ('Koh Samui', 'TH', 9.51, 100.01, 'i', '苏梅岛'), ('Koh Phi Phi', 'TH', 7.74, 98.774, 'i', '皮皮岛')]
for n, cc, la, lo, k, al in X: add(n, cc, la, lo, k, 9e8, al.split('|'))
E = set(k for k in seen)
near = lambda la, lo, n: any(abs(la - x[2]) < .3 and abs(lo - x[3]) < .3 and flat(x[0]).split()[0] in flat(n) for x in X)
SEA = {'MY', 'SG', 'TH', 'ID', 'VN', 'PH', 'CN', 'TW', 'HK', 'MO', 'JP', 'KR'}
for l in open(G + '/cities5000.txt', encoding='utf8'):
    f = l.rstrip('\n').split('\t'); name, asc, alt, la, lo, code, cc, a1, pop = f[1], f[2], f[3].split(','), float(f[4]), float(f[5]), f[7], f[8], f[10], int(f[14] or 0); dem = int(f[16] or 0)
    if code in ('PPLX', 'PPLH', 'PPLQ', 'PPLW') : continue
    al = []
    if pop > 100000 or cc in SEA: al += [a for a in alt if han(a)][:3]
    if pop > 300000 or cc in ('MY', 'SG'):
        z = []
        for a in alt:
            if re.fullmatch(r"[A-Za-z .'-]{4,24}", a) and all(flat(a)[:4] != flat(b)[:4] for b in z + [name]): z.append(a)
        al += z[:8]
    al += {('Kuala Lumpur', 'MY'): ['KL'], ('Ho Chi Minh City', 'VN'): ['Saigon', 'HCMC', 'Sai Gon'], ('New York City', 'US'): ['NYC'], ('Los Angeles', 'US'): ['LA'], ('Johor Bahru', 'MY'): ['JB'], ('Kota Kinabalu', 'MY'): ['KK'], ('Hong Kong', 'HK'): ['HK'], ('Kota Bharu', 'MY'): ['KB'], ('Mumbai', 'IN'): ['Bombay'], ('Beijing', 'CN'): ['Peking'], ('San Francisco', 'US'): ['SF'], ('Denpasar', 'ID'): ['Bali']}.get((name, cc), [])
    big = pop >= 400000 or code == 'PPLC'; k = 'c' if big else 'b' if coast(la, lo) and pop < 150000 else 'm' if dem > 1500 else 't'
    add(name, cc, la, lo, k, pop * (4 if code == 'PPLC' else 1) + (3e5 if cc == 'MY' else 0), al, A.get(f'{cc}.{a1}', ''))
KW = dict(island='i', mountain='m', park='p', lake='l', beach='b', waterfall='w', heritage='h', glacier='g', desert='d', themepark='f', hill='m', temple='T'); w = {}
for p in sorted(glob.glob(R + '/.cache/wiki-*.json')):
    for x in json.load(open(p)): w.setdefault((x['en'], round(x['la'], 1), round(x['lo'], 1)), x)
for x in w.values():
    if len(x['en']) > 34 or near(x['la'], x['lo'], x['en']): continue
    add(x['en'], x['cc'], x['la'], x['lo'], KW[x['k']], x['n'] * 9000, [x['zh'], x['ms']])
rows.sort(key=lambda r: -r[0]); open(R + '/data/places.txt', 'w', encoding='utf8').write(json.dumps(dict(regions=list(used), countries=C), ensure_ascii=False, separators=(',', ':')) + '\n' + '\n'.join(r[1] for r in rows)); print(len(rows), 'places')
