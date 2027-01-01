# Your year in trips, as a film

Type your home and the places you went, choose plane, car, bus, train or boat for each leg, and get your own 3D film with music, ready to save as an MP4.

**Open it: https://nicksonthc.github.io/trip-maker/**

Everything happens in your browser. No trips are uploaded or stored on a server. A copied link carries the trips after the `#`, which browsers do not send to the host.

## Run it yourself

```
npm install
node tools/build.mjs       # dist/: plain files for any web host
node tools/serve.mjs       # http://localhost:4327/ with a local tile cache
node tools/test.mjs        # checks: link warn offline stop phone many
node tools/marks.mjs out.jpg            # every landmark on one sheet
node tools/film.mjs out.mp4 sample      # saves a film through the page's own button
sh tools/publish.sh        # source to main, built page to gh-pages
```

## How it works

- `src/plan.js` turns the typed trips into legs, times and camera moves. `geo.js` loads map tiles, builds a sharper patch around each stop and finds the way: land for car, bus and train, water for boats. `globe.js`, `film.js` and `hud.js` draw. `music.js` writes the soundtrack for that timeline. `mp4.js` saves it.
- `marks.js` has 18 general landmarks and 48 famous ones, all drawn in code. The page picks one by position and type of place, and you can change it.
- Limits: 12 trips, 30 stops.
- Road, rail and boat distances are estimates from a coarse search over real heights, not real timetables or roads.
- `hosting/` holds an untested Cloudflare Pages Function that caches map tiles, for a busier copy of this page.

## Maps and credits: non-commercial use only

The satellite pictures, including `data/world-c.webp`, are **CC BY-NC-SA 4.0**. This page, and the films made with it, may not be used commercially without a licence from EOX. Keep the credit on the page and in the films.

- Satellite: [EOxCloudless](https://cloudless.eox.at) by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2020), [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/); resized and recoloured here
- Heights: [Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) on AWS (Mapzen and its sources)
- Places: [GeoNames](https://www.geonames.org/), CC BY 4.0, and [Wikidata](https://www.wikidata.org/), CC0
- Clouds: from the three.js examples
- Code: [three.js](https://threejs.org) (MIT), [mediabunny](https://mediabunny.dev) (MPL-2.0), [flag-icons](https://github.com/lipis/flag-icons) (MIT). Fonts: Big Shoulders Display and B612 (OFL 1.1)
