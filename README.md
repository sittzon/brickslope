# Brickslope

A brick ski resort you can play in any modern browser and install as an app: two peaks, three chairlifts (Summit
Express, East Peak, West Bowl), nine runs from green to black plus an off-piste line, and 180 guests skiing, queueing,
riding and taking breaks at the lodge. Tap a guest to ride as them, and help fallen skiers back on their feet. Your
best number of assists is saved on the device.

Built on [fieldkit](https://github.com/sittzon/fieldkit), kept in `fieldkit/` as a git subtree:

- **Server** (`server.js`): fieldkit's static host (brotli / gzip, ETags) and its generated service worker. The
  worker's version is a hash of every file, so each deploy updates installed copies and the game plays offline.
- **Page** (`public/app.js`): `client/pwa.js` (worker registration, install button), `audio/core.js` (procedural
  sounds: ski hiss, crash, rescue chime, lift clack) and `input/devices.js` (gamepad).
- **Game** (`public/game.js`): the WebGL2 renderer and the resort simulation.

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
| Map | drag to pan, wheel zoom, Q/E rotate, click a guest | drag, pinch, tap a guest | left stick pan, right stick turn/zoom, A ride, Y find a fallen guest |
| Riding | A/D steer, W push, S brake, E interact, Esc leave | stick, Push, Brake | left stick, RT push, LT brake, A interact, B leave |

## fieldkit subtree

```sh
git subtree pull --prefix fieldkit https://github.com/sittzon/fieldkit.git main --squash   # update the engine
```

`npm run icons` redraws the app icons.
