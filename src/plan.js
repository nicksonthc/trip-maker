// The film as data, made from what the visitor typed: legs, stops, times and camera. setPlan() fills the live bindings below.
export const BEAT = 0.5, R = 100, KM = 6371; const DEG = Math.PI / 180;     // 120 beats a minute; globe radius in scene units, in km
export const vec = (lat, lon) => { const c = Math.cos(lat * DEG); return [c * Math.cos(lon * DEG), Math.sin(lat * DEG), -c * Math.sin(lon * DEG)]; };
export const ll = (p) => [Math.asin(Math.max(-1, Math.min(1, p[1]))) / DEG, Math.atan2(-p[2], p[0]) / DEG];
export const ang = (a, b) => { const p = vec(a.lat, a.lon), q = vec(b.lat, b.lon), x = p[1]*q[2]-p[2]*q[1], y = p[2]*q[0]-p[0]*q[2], z = p[0]*q[1]-p[1]*q[0]; return Math.atan2(Math.hypot(x, y, z), p[0]*q[0] + p[1]*q[1] + p[2]*q[2]); };
export const km = (a, b) => ang(a, b) * KM, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, smoother = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const COLORS = ['#ffb52e', '#ff5d4d', '#3fe0bd', '#8fb4ff', '#ff86c8', '#c4e05a', '#ff9a5c', '#6fd3ff', '#d9a2ff', '#ffe17a', '#7fe38f', '#ff8fa3'];
export let YEAR = 2026, HOME = null, TRIPS = [], LEGS = [], STOPS = [], PASS = [], T_GO = 6, T_END = 6, DURATION = 13, TOTAL_KM = 0; export const T_HOME = 8 * BEAT;
const D0 = { c: 330, t: 240, b: 180, i: 200, m: 230, f: 190, T: 230, h: 230 };
export function titleOf(trip, countries, homeCc) { if (trip.title) return trip.title; const s = trip.stops, C = [...new Set(s.map((x) => x.cc))]; if (s.length === 1) return s[0].name; if (C.length === 1 && C[0] !== homeCc) return countries[C[0]] ?? s[0].name; if (C.length === 1) return s.length === 2 ? `${s[0].name} & ${s[1].name}` : countries[C[0]] ?? s[0].name; const N = C.map((c) => countries[c] ?? c); return N.length === 2 ? N.join(' & ') : `${N[0]} to ${N[N.length - 1]}`; }
// data = { year, home, trips: [{ m, title, back, stops: [{ name, cc, lat, lon, kind, by }] }] };  route(a, b, by) = { km, pts: [[x,y,z]...] } or null
export function setPlan(data, route, countries = {}) {
  YEAR = data.year; TRIPS = []; LEGS = []; STOPS = []; PASS = []; const place = (p, i) => ({ ...p, d: D0[p.kind] ?? 220, pitch: 57, head: [-12, 8, -18, 14, -6, 20][i % 6] }); HOME = { ...place(data.home, 1), sub: 'Home', isHome: true }; let n = 0;
  const list = data.trips.filter((q) => q.stops.length).map((q, i) => ({ q, i })).sort((a, b) => a.q.m - b.q.m || a.i - b.i); const many = list.reduce((s, x) => s + x.q.stops.length, 0) > 14;
  list.forEach(({ q }, i) => { const same = list.filter((x) => x.q.m === q.m), k = same.findIndex((x) => x.q === q), w = 1 / same.length; const t = { i, m: q.m, month: MONTHS[q.m].toUpperCase(), color: COLORS[i % COLORS.length], back: q.back ?? 'fly', y0: q.m + k * w, yw: w }; t.stops = q.stops.map((s) => ({ ...place(s, n++), trip: t })); t.title = titleOf(q, countries, data.home.cc); const C = [...new Set(q.stops.map((s) => countries[s.cc]))].filter(Boolean); t.country = C.every((c) => t.title.includes(c)) ? '' : C.slice(0, 3).join(', '); TRIPS.push(t); });
  // neighbours decide how big a landmark may be, so that two never stand on each other
  const all = [HOME, ...TRIPS.flatMap((t) => t.stops)]; for (const s of all) { let near = 1e9; for (const o of all) { const d = km(s, o); if (d > 1.5) near = Math.min(near, d); } s.size = Math.min(s.d * .066, Math.max(1.3, near * .44)); s.d = Math.max(22, s.size / .066); }
  let b = 12; T_GO = b * BEAT; const flyBeats = (d) => d > 6000 ? 8 : d > 2600 ? 6 : 5, roadBeats = (d) => d > 1500 ? 6 : d > 500 ? 5 : d > 150 ? 4 : 3; let sum = 0;
  const leg = (a, c, by, trip, first, back) => { const r = by === 'fly' ? null : route(a, c, by), D = r?.km ?? km(a, c); let n = by === 'fly' ? (first || back ? flyBeats(D) : 4) : roadBeats(D); if (first) n = Math.max(n, 5); if (back && D > 6000) n--; if (D < 1) n = 1; LEGS.push({ by, fly: by === 'fly', a, b: c, km: D, kmBefore: sum, pts: r?.pts, t0: b * BEAT, t1: (b + n) * BEAT, trip, back: !!back }); sum += D; b += n; };
  TRIPS.forEach((trip, i) => { let at = HOME; trip.t0 = b * BEAT; trip.stops.forEach((s, j) => { leg(at, s, s.by, trip, j === 0); s.t = b * BEAT; STOPS.push(s); b += trip.stops.length === 1 ? 4 : many && s.by !== 'fly' ? 2 : 3; s.until = b * BEAT; at = s; }); leg(at, HOME, trip.back, trip, false, true); trip.last = at; trip.t1 = b * BEAT; PASS.push(trip.t1); b += i === TRIPS.length - 1 ? 3 : 1; });
  T_END = b * BEAT; DURATION = Math.ceil((T_END + 7) / 2 - .3) * 2; TOTAL_KM = sum;
  // the globe at the start and the end: turned so that all places can be seen
  const c = [0, 0, 0]; for (const s of all) vec(s.lat, s.lon).forEach((v, i) => { c[i] += v * (s === HOME ? 1.5 : 1); }); const [la, lo] = ll(c.map((v) => v / Math.hypot(...c))); MID = { lat: clamp(la * .8, -30, 34), lon: lo };
}
export let MID = { lat: 15, lon: 100 };
export const flown = (l, t) => { const x = clamp((t - l.t0) / (l.t1 - l.t0)); return l.fly ? mix(smoother(x), x * x * (3 - 2 * x), .6) : mix(smoother(x), x * x * (3 - 2 * x), .8); };
export const kmAt = (t) => { let s = 0; for (const l of LEGS) s += l.km * flown(l, t); return s; };
// position on the year's ruler, 0 = start of January, 12 = end of December
export function yearAt(t) { const P = [[0, 0], [T_GO, Math.min(.15, TRIPS[0]?.y0 ?? .15)]]; for (const q of TRIPS) P.push([q.stops[0].t, q.y0 + .35 * q.yw], [q.last.until, q.y0 + .75 * q.yw], [q.t1, q.y0 + (q.yw < 1 ? 1 : 1.1) * q.yw]); const l = P[P.length - 1][1]; P.push([T_END + 1.5, Math.max(11.5, l)], [DURATION, Math.max(11.92, l)]); for (let i = 1; i < P.length; i++) if (t <= P[i][0]) return Math.min(11.95, mix(P[i - 1][1], P[i][1], smooth(P[i - 1][0], P[i][0], t))); return 11.92; }
// ---- camera: rough targets first, then softened so that it never stops dead
const key = (s, t) => { const x = s.isHome ? 0 : clamp(t - s.t, -1, 14); return { lat: s.lat, lon: s.lon, d: s.d * .84 * (1 - .035 * clamp(x, 0, 4)), pitch: s.pitch, head: s.head + x * 2.6 }; };
const nlerp = (a, c, k) => { const p = vec(a.lat, a.lon), q = vec(c.lat, c.lon), w = ang(a, c); if (w < 1e-7) return p; const s = Math.sin(w); if (s < 1e-4) return p; const x = Math.sin((1 - k) * w) / s, y = Math.sin(k * w) / s; return p.map((v, i) => v * x + q[i] * y); };
export const along = (l, k) => { if (!l.pts) return nlerp(l.a, l.b, k); const n = l.pts.length - 1, x = clamp(k) * n, i = Math.min(n - 1, Math.floor(x)); return l.pts[i].map((v, c) => mix(v, l.pts[i + 1][c], x - i)); };
function target(t) {
  if (t < T_HOME) { const k = smoother((t - 1.6) / (T_HOME - 1.6)), g = { lat: clamp(HOME.lat * .8 + 6, -40, 44), lon: HOME.lon - 18 + t * 6, d: 34000 }, h = key(HOME, 0); return { p: nlerp(g, h, smooth(0, .75, k)), ld: mix(Math.log(g.d), Math.log(h.d), k), pitch: mix(0, h.pitch, smooth(.45, 1, k)), head: mix(0, h.head, k) }; }
  if (t >= T_END) { const k = smoother((t - T_END) / 3.2), h = key(HOME, 0), g = { lat: MID.lat, lon: MID.lon - 8 + clamp(t - T_END, 0, 20) * 2.2, d: 38500 }; return { p: nlerp(h, g, k * k * k), ld: mix(Math.log(h.d), Math.log(g.d), k), pitch: mix(h.pitch, 0, smooth(0, .6, k)), head: mix(h.head, 0, k) }; }
  const l = LEGS.find((l) => t >= l.t0 && t < l.t1);
  if (l) { const x = (t - l.t0) / (l.t1 - l.t0), A = key(l.a, l.t0), B = key(l.b, l.t1), e = flown(l, t), D = l.km, dh = ((B.head - A.head + 540) % 360 + 360) % 360 - 180; let ld = mix(Math.log(A.d), Math.log(B.d), smoother(x)), pitch = mix(A.pitch, B.pitch, x);
    if (l.fly) { const top = Math.log(clamp(D * 1.35 + Math.min(700, D * 1.6), 200, 15500)), w = Math.pow(Math.sin(Math.PI * clamp(x * .96 + .02)), .7); ld = mix(ld, Math.max(top, ld), w); pitch = mix(pitch, D > 6000 ? 30 : 46, w); }
    else { const w = Math.pow(Math.sin(Math.PI * x), .8), top = Math.log(clamp(D * 1.25, 40, 9000)); ld = mix(ld, Math.max(ld, top), w * .85); pitch = mix(pitch, 50, w); }
    return { p: along(l, e), ld, pitch, head: A.head + dh * smoother(x) }; }
  const s = STOPS.find((s) => t >= s.t && t < s.until) ?? HOME, k = key(s, t); return { p: vec(k.lat, k.lon), ld: Math.log(k.d), pitch: k.pitch, head: k.head };
}
const HZ = 60; let TRACK = [];
export function buildCamera(heightKm) { const N = Math.ceil((DURATION + .1) * HZ), raw = []; let last = 0;
  for (let i = 0; i < N; i++) { const q = target(i / HZ); while (q.head - last > 180) q.head -= 360; while (q.head - last < -180) q.head += 360; last = q.head; raw.push([...q.p, q.ld, q.pitch, q.head, heightKm(q.p, Math.exp(q.ld))]); }
  const sig = .2 * HZ, W = []; for (let k = -Math.ceil(sig * 3); k <= sig * 3; k++) W.push([k, Math.exp(-k * k / (2 * sig * sig))]); const tot = W.reduce((s, w) => s + w[1], 0);
  TRACK = raw.map((_, i) => { const o = [0, 0, 0, 0, 0, 0, 0]; for (const [k, w] of W) { const r = raw[clamp(i + k, 0, N - 1)]; for (let c = 0; c < 7; c++) o[c] += r[c] * w; } return o.map((v) => v / tot); }); }
export function cameraAt(t) { const x = clamp(t * HZ, 0, TRACK.length - 1.001), i = Math.floor(x), f = x - i, a = TRACK[i], c = TRACK[i + 1], q = a.map((v, k) => mix(v, c[k], f)), n = Math.hypot(q[0], q[1], q[2]); return { p: [q[0] / n, q[1] / n, q[2] / n], d: Math.exp(q[3]), pitch: q[4] * DEG, head: q[5] * DEG, h: q[6] }; }
export const exag = (d) => { const P = [[20, 1.15], [60, 1.4], [200, 2.4], [600, 4.5], [2500, 9], [12000, 13]]; if (d <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (d < P[i][0]) return mix(P[i - 1][1], P[i][1], Math.log(d / P[i - 1][0]) / Math.log(P[i][0] / P[i - 1][0])); return 13; };
