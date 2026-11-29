# Brickslope

A brick ski resort you can play in any modern browser and install as an app.

- **Four peaks**: Brick Summit, East Peak, North Peak and the Sentinel.
- **Five lifts of four kinds**: Summit Express and East Peak lift (four-seat chairs), West Bowl double (two-seat chair),
  North Gondola (six-seat cabins) and Shoulder T-bar.
- **Twelve runs** from green to black, and **four off-piste lines**, with trail-map boards at every lift station.
- **180 guests** skiing, queueing, riding and taking breaks at the lodge.
- **Missions**: dig out a stuck snowmobile, catch a pickpocket from their description, find a lost child, and help
  fallen skiers. Ride as any guest and press E (A on a pad) at the target.
- **Avalanches**: the danger level (1-5) rises while people ski off-piste, faster in snowfall. Place control charges
  to release a slope safely, or, when one releases on its own, follow the beacons and dig out the buried skiers
  before time runs out.
- **Resort map**: an overlay of the whole resort with lifts, runs, peaks, guests, missions and danger zones (Map, M,
  or View on a pad). In the overview, click it to look there.

Your best score is saved on the device.

Built on [fieldkit](https://github.com/sittzon/fieldkit), kept in `fieldkit/` as a git subtree:

- **Server** (`server.js`): fieldkit's static host (brotli / gzip, ETags) and its generated service worker. The
  worker's version is a hash of every file, so each deploy updates installed copies and the game plays offline.
- **Page** (`public/app.js`): `client/pwa.js` (worker registration, install button), `audio/core.js` (procedural
  sounds: ski hiss, crash, rescue chime, lift clack) and `input/devices.js` (gamepad).
- **Game** (`public/game.js`): the WebGL2 renderer and the resort simulation; `public/missions.js` the missions and
  avalanches; `public/map.js` the resort map.

## Run

```sh
npm start             # http://localhost:8080  (PORT, HOST)
npm run dev           # reads files from disk on each request
npm test
```

No dependencies to install; Node 20+.

## Docker

```sh
docker compose up -d --build      # http://localhost:8080  (PORT=9000 docker compose up ... to change it)
```

Or `docker build -t brickslope . && docker run -p 8080:8080 brickslope`. Health check: `GET /healthz`.

Browsers only treat it as an installable, offline app over HTTPS (or on `localhost`), so put it behind your usual
TLS reverse proxy when you host it.

## Controls

| | Keyboard / mouse | Touch | Gamepad |
|---|---|---|---|
| Overview | drag to pan, wheel zoom, Q/E rotate, click a guest, M map | drag, pinch and twist, tap a guest | left stick pan, right stick turn/zoom, A ride, Y find a fallen guest, View map |
| Riding | A/D steer, W push, S brake, E interact, M map, Esc leave | stick, Push, Brake, Map | left stick, RT push, LT brake, A interact, B leave, View map |

## fieldkit subtree

```sh
git subtree pull --prefix fieldkit https://github.com/sittzon/fieldkit.git main --squash   # update the engine
```

`npm run icons` redraws the app icons.
