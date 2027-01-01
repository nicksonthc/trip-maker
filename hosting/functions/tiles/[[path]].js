// Cloudflare Pages Function: /tiles/<c|h>/<z>/<x>/<y>. Keeps every map tile for 90 days, so the open map services are asked only once for each.
const FROM = { c: (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/${z}/${y}/${x}.jpg`, h: (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png` };
export async function onRequestGet({ request, waitUntil }) {
  const path = new URL(request.url).pathname; if (path === '/tiles/ok') return new Response('tiles');
  const m = /^\/tiles\/([ch])\/(\d{1,2})\/(\d{1,6})\/(\d{1,6})$/.exec(path); if (!m || +m[2] > 14 || +m[3] >= 2 ** +m[2] || +m[4] >= 2 ** +m[2]) return new Response('Not found', { status: 404 });
  const key = new Request(new URL(path, request.url)), hit = await caches.default.match(key); if (hit) return hit;
  const r = await fetch(FROM[m[1]](m[2], m[3], m[4])); if (!r.ok) return new Response('Not available', { status: 502, headers: { 'cache-control': 'no-store' } });
  const out = new Response(r.body, { headers: { 'content-type': m[1] === 'c' ? 'image/jpeg' : 'image/png', 'cache-control': 'public, max-age=7776000, immutable' } }); waitUntil(caches.default.put(key, out.clone())); return out;
}
