# Brickslope

A brick ski resort for young players (about 5 to 8) that you can play in any modern browser and install as an app.
Buttons are pictures with a word or two, nothing can go badly wrong, and there is always something to poke at. The
game fills the screen: one row of buttons at the top, the toys at the bottom, hints that fade, and settings behind ⚙️.

- **Day and night**: a day lasts twelve minutes. The sun crosses the sky, the evening turns golden, and at night the
  lamps along the runs and the windows light up under the stars. Most guests go to bed, and the night owls ski on with
  headlamps (so do you). The 🌅 / 🌙 / 🌄 button skips to the evening, the night or the morning as a quick time-lapse.
- **What guests want**: every guest slowly gets cold, hungry, tired or needs the loo (faster on a windy chair, in the
  snow, at night or after a fall; tired skiers fall more). A bubble shows what they want (🥶 🍔 😴 🚻). At the bottom
  of a run they do something about it: a cup at a cocoa stand, or into the lodge or the nearest hut. They come out
  happy 😊. Tap a guest to see what they want.
- **Snow and snowcats**: the runs change through the day. Skiers wear fresh corduroy into bumps, and while it snows
  fresh powder piles up and covers both (deepest off piste). Guests like fresh corduroy (😍), good skiers go
  looking for powder (🤩), and bumps slow skiers down and make the tired ones fall. In the evening two snowcats drive
  out with their beacons turning and headlights on, groom the runs that need it most and leave fresh stripes behind;
  by morning they are back in their spots. Tap a snowcat for its card: send one parked by day out to groom, or drive it.
- **Ski patrol**: three patrollers in red with a white cross wait by the patrol hut with their snowmobiles. A guest
  who has been lying in the snow a while (time enough for a player to help first) gets one: up the run on the
  snowmobile, a knee in the snow, and up they get; now and then onto the rescue sled and down to the hut for a
  plaster. A fall off piste brings the rescue helicopter from its pad in the forest. At a snow slide the helicopter
  lands with Rex, the avalanche dog, who sits barking by each skier still under the snow until a player digs them
  out. Tap a snowmobile or the helicopter for its card, or Rex to follow him.
- **Fly the helicopter**: send it yourself: *🚁 Send the helicopter* on a fallen guest's card, or *🆘 Fetch* on the
  helicopter's card (tap it). Or take the controls with *🚁 Fly it!*, in the third person or from the pilot's seat (🎥 / V
  switch, as on skis). The stick or the arrows fly forward and turn, ⬆️ / ⬇️ (Space / Shift) go up and down. It can't
  crash: it rises over slopes and treetops and only sets down on open snow. An arrow points to whoever is lying in the
  snow; near them the button lands for you and picks them up, and at the helipad or the patrol hut drops them off for
  stars. At a snow slide it lets Rex out. *Back* hands it to its own pilot, who flies it home.
- **Drive everything** (`public/drive.js`): every vehicle's card has *🎮 Drive!*, in the third person or from the
  driver's seat, the same stick and buttons as the helicopter. A **snowcat** grooms every run it drives over (the arrow
  points to the run that needs it most; the button honks). A **snowmobile** helps a fallen guest up (+3 stars) and
  takes one riding on its sled to the patrol hut. A **train** (tap it) goes with *Go* and *Stop*, through the hollow
  tunnels, never into the train ahead; stopped at a platform, passengers get off and on. The trains behind wait for
  it, and after *Back* it catches up with the timetable. Vehicles stop at trees, houses and cliffs. Playing together,
  the others see you drive (the train too, off its timetable), and a vehicle a friend drives is theirs until they let go.
- **Ski school**: a teacher in red waits by the magic carpet. Beginners (skiers who aren't good yet) sometimes go to
  ski school after a run; when a few are waiting she blows her whistle and the class follows her in a line, three
  times round: walk to the carpet, ride it up, then snake down round four cones. Every pupil comes out a better
  skier. Ride a skier to the school and press 🎓 to join: you go first behind the teacher, the carpet takes you up,
  and you ski the cones yourself (hands off, your skis follow her line). Three rounds give a diploma and stars, more
  for more cones. Closed at night.
- **Litter**: now and then a guest drops a can, a cup, a wrapper, a banana skin or a bottle (in a lift queue, at the
  cocoa stand or the bonfire, on a platform, or from a chair onto the slope below). Ride (or walk) up to it and
  press 🗑️ to pick it up, then take it to a green bin (by the lodge, the ski school and every lift): a star for each
  piece. Litter nobody picks up, Jansson the janitor (green overalls, orange hat) walks out for, takes to a bin and
  goes back to his spot by the lodge.
- **Walking**: while riding, 🥾 (or B) takes the skis off to walk about and explore: Go walks (slower uphill), the
  stick turns, you climb a brick step but not through trees or into houses. 🎿 puts them back on; so does the lift.
- **Build with your stars**: 🏗️ on the toy bar opens the shop. The stars (every star collected on this device, less
  what has been spent) build sixteen things, cheapest first: a lantern post that glows after dark (3), a giant snowman
  (5), a Christmas tree (8), a hot-dog stand where hungry guests queue (10), a snow castle (12), a waffle stand (12), a
  children's slide that kids climb and whizz down, even while their family waits by the lift (14), an igloo café and a
  sauna where cold guests go in to warm up (15, 18), an ice rink on the pond where guests skate (20), a bandstand where
  a band of three plays and the guests dance (22), a carousel (25), a lookout tower that guests climb for the view
  (28), a terrain park on Sunny Side (30), a Ferris wheel (35) and a hot-air balloon that takes three guests up into
  the sky and back every minute or so, its burner glowing on the way up (45). You choose where each goes (the rink and
  the park have their own places), and can move it or take it away later (your stars come back). Playing together
  the builds are the server's, so everyone sees the same resort; alone, the device keeps its own.
- **Snowballs**: while riding, tap the snow (or F, or X on a gamepad) to throw one where you tapped; tap a guest and
  it flies at them. A hit guest laughs, and one on foot throws back two or three times (sometimes a neighbour joins
  in); a star for each guest hit, once a minute each. Hit, and there is snow on your screen. Now and then two guests
  start a little fight of their own. Playing together, snowballs fly on every device, so friends can hit each other.
- **Sledding**: a short hill south of the pond, below the little wood and above the railway, with a rack of four
  plastic pulkas at the bottom.
  Ride or walk up to the rack and press 🛷: Go pulls the pulka uphill behind you; turn downhill and Go sits you down
  and pushes off; steer as you slide, Stop digs your heels in. A slide from the top to the bottom gives a star. 🥾
  (or the lift) puts the pulka back. Guests come by now and then for a few runs of their own.
- **Lift breakdowns**: now and then a lift stops. The chairs halt and swing on the cable with their riders, a light
  blinks orange on the bottom station and a 🔧 hangs over it; nobody boards, so the queue grows, and after a while some
  give up and walk to another lift. A mechanic in orange with a yellow hard hat comes out with a toolbox, climbs one of
  the first towers, bangs away up there in a shower of sparks, climbs down, a thumbs up, and the lift starts again.
  Ride up to the tower foot and hand up a spanner for a star; stuck in the queue, the button lets you leave it. When
  and where comes from the lifts' clock, so everyone playing together sees the same lift stop and their chairs stay
  in step.
- **Families and friends**: about half the guests came with someone. A family is one or two grown-ups and one to
  three children (small skiers who stick to the easy runs), all in the same jacket; friends are two to four in the
  same helmet with a white stripe. The guest card says who they're with. A group queues for the lift together, waits
  at the top for whoever is on the chairs behind, then skis the same run in a line at the slowest one's speed. At the
  bottom they stand in a circle by the next lift until everyone is down, then decide together: lunch, bed, or up
  again. Now and then a child takes the wrong run and ends up alone and crying (🧒 over their head) while the family
  waits, worried. Ride someone to the child and press 🧒: they follow you, a marker shows the way, and when they're
  back with the family you get stars. Ride someone who has a group and the others come along: behind you down the
  runs, into the queue after you and off at the top after you.
- **Daily wishes**: every in-game morning, three wishes: an easy one (wave to guests, put hats on them, take the
  train, ride a given lift, find an animal), a bigger one (snowball hits, jumps, sledding, litter, helping skiers who
  fell, three different lifts, the troll, the crystal cave, the balloon, something for the season) and a special one (bring a lost child home, ride a lift with your family or friends, a
  ski school diploma, a mission, the slalom race, the torchlight descent). ✨ 1/3 in the top row shows how far along you are; tap it for the list. Each wish
  that comes true gives 2 stars, all three 5 more. Unfinished ones go at the next morning.
- **Events**: two a day, at the same time for everyone playing together. Late in the morning, a **slalom race** on
  the Red run: gates go up, a start banner at the top and a finish arch at the bottom, a crowd gathers at the finish
  and four racers go down one after another, each timed. Ride to the start and press 🏁: a count of three, then
  through the gates (a missed one costs two seconds); your place among the racers gives stars (6 for a win). At
  dusk, a **torchlight descent**: a line of skiers with burning torches snakes slowly down the Blue run while guests
  watch from the bottom. Ride up to the line and press 🔥 to carry a torch with them. A chip under the mission cards
  says what's on (🎿 to go there).
- **Animals**: reindeer graze at the edge of the forest, foxes trot across the runs (more at night), white snow
  hares hop about and bolt from skiers, blue tits sit on the lift towers and fly up when your chair comes by, and at
  night an owl with glowing eyes sits on a tree by the lodge. Guests wave at the animals they pass. Tap one and it
  does its thing (a fox dives into the snow after a mouse); finding each kind, by tapping it or riding past it, gives
  stars once (the kinds found are saved on the device).
- **Toy box**: put snowmen, jump ramps, cocoa stands and fireworks on the snow with a tap, or change the weather.
  More toys (▶️) change what the resort does: a **bonfire** (cold guests gather round it; at night it lights the snow),
  a **music speaker** (guests nearby dance, right there in the lift queue, and some come over), a **rope** across a
  run (closed: guests pick other runs, and a snowcat comes out to groom it; tap the rope to open the run again) and a
  **snow gun** (fresh snow on the run in front of it, which the good skiers go looking for). Guests wave at the
  snowmen, fly off the ramps (good skiers spin), walk over for a cup of cocoa and cheer at the fireworks. Tap a toy to
  wiggle it. Up to twelve toys stay out, saved on the device; a ramp put near a run lines up with it.
- **Ride as anyone**: tap a guest, then *Ride!* (or *Wave*, or *Hat* for a party hat, crown, top hat or antlers).
  Riding is gentle: let go of the steering and the skis follow the run, trees and rock steps are soft bumps, and
  ramps send you flying.
- **Stars**: trails of gold stars along the runs, big jumps, helping fallen skiers and missions all give stars. Every
  20 stars there are fireworks.
- **Missions**: dig out a stuck snowmobile, find a child lost from ski school, play hide and seek with the guest in the
  golden crown (hiding beside a run, peeking out now and then), and dig out skiers after a snow slide (no timer). An
  arrow shows the way while riding.
- **The resort**: four peaks, six lifts (chairs, a gondola and a T-bar), seventeen runs and four off-piste lines, five
  train stations and 180 guests. Every lift has an easy way down.
- **The map** (🗺️ or M): a round picture button for each place a child might want to go (🏠 the village, 🎓 the ski
  school, 🧌 the Troll Forest, 🐧 Penguin Island, …). From the overview a tap flies there; while riding, an arrow shows the
  way. 🔤 puts names on everything.
- **The Troll Forest**: a slow green run, the Troll Trail, winds down through the trees in the middle valley, past
  lanterns and through a snow tunnel, to a troll who sleeps by a fire. 👃 tickles it awake. Five gnomes hide along the
  trail, somewhere new each morning; find them all and they have a party round the fire.
- **The crystal cave**: inside the North Peak tunnel the train slows down in a cave of glowing crystals with a lake, bats
  and a miner who waves. Take the train to see it; a few crystals at the tunnel mouths give it away.
- **Penguin Island**: a small island of its own in the sky. Two balloons shaped like penguins go there from a dock by the
  village, one up as the other comes down; press 🎈 at the dock. Up there are an ice castle, an igloo, a frozen pond and
  ten penguins: walk up to one and it follows you, five make a parade. 🐟 feeds them, and 🐧 on top of the hill is a
  slide on your belly. At night there are northern lights over it. A skier left up there comes home by themselves.
- **Seasons**: by the device's date (or chosen in ⚙️) the resort dresses up for Lucia, Christmas (fireworks at New Year),
  the winter break or Easter: the village square, the lifts, the guests' hats and the troll. There are presents, buns,
  medals or eggs to find by the green runs, the torchlight descent becomes a Lucia procession, and at night Santa or the
  Easter witches fly over (tap them for stars).

- **Play together**: open the game on several devices from the same server (⚙️ shows the address for the home
  network). Everyone is an animal (🦊 Fox, 🐻 Bear, 🐼 Panda, …) and sees the others ski, ride the same chairs, drive and help.
  Friends wear a label in their colour with their name and what they do; off the screen, a pointer at its edge shows the
  way and how far. They are on the map too, and a tap on one in the friends row flies there and follows them.
  Toys, what is built with stars, snowballs, fireworks, the weather, the time of day, the world (island or mainland) and the missions are shared (whoever digs out a skier gets the stars, and the others
  see who helped). Up to eight players. Each device keeps its own background guests, animals, snow, ski patrol, ski school, litter and guest sledders.
- **Telemetry**: each page reports its errors, warnings, the connection's steps and how long the start took to its
  server (`public/telemetry.js` → `POST /api/log`), and the server logs what it sees of each connection (opened,
  joined or resumed, refused and why, closed with its code). All of it goes to the server's log
  (`docker logs brickslope 2>&1 | grep -aE '\[(client|server)\]'`) and, with `TELEMETRY_FILE` (in Docker
  `/data/telemetry.jsonl`, kept under 5 MB), to a JSON-lines file. Nothing is read back over HTTP.
- **English or Swedish**: Swedish on a device set to Swedish, in Sweden, or on Stockholm time; English otherwise.
  ⚙️ switches it.
- **Slow devices welcome**: fieldkit's quality governor picks the frame rate, resolution, effects and detail for the
  device and remembers it (⚙️ Picture: Auto, or Low / Medium / High). See [Detail](#detail).

The stars collected are saved on the device.

Built on [fieldkit](https://github.com/sittzon/fieldkit), kept in `fieldkit/` as a git subtree:

- **Server** (`server.js`): fieldkit's static host (brotli / gzip, ETags) and its generated service worker. The
  worker's version is a hash of every file, so each deploy updates installed copies and the game plays offline.
- **Playing together** (`resort.js`, `shared/protocol.js`, `public/net.js`): fieldkit's WebSocket endpoint, snapshot
  sessions (deltas against what each device confirmed) and fixed 20 Hz loop on the server; its `Connection`
  (reconnect, resume, clock sync) on the page. Each device is the authority on its own skier, the vehicle it drives (the server lets the first
  one keep it) and where it looks on the overview; the server keeps the
  toys (in `TOYS_FILE` if set), the weather and the missions, and its clock runs the lifts and the time of day. One device (the player
  with the lowest id) plans the missions as small plans every device builds the same way; parts done go through the
  server. A copy of `public/` on a plain static host plays alone.
- **Quality** (`public/app.js`): fieldkit's `QualityGovernor` with its per-device-class policies and `gfx/device.js`
  pixel budgets.
- **Page** (`public/app.js`): `client/pwa.js` (worker registration, install button), `audio/core.js` (procedural
  sounds: ski hiss, star chimes, boings, jumps, fireworks, lift clack) and `input/devices.js` (gamepad).
- **Game** (`public/game.js`): the WebGL2 renderer and the resort simulation; `public/toys.js` the toy box, stars, what is built with stars (`public/build.js` the shop),
  jumps and hats; `public/animals.js` the animals; `public/snow.js` the snow on the runs and the snowcats; `public/patrol.js` the ski patrol, the helicopter and the dog; `public/skischool.js` the ski school; `public/sleds.js` the sledding hill; `public/snowballs.js` the snowballs; `public/liftfix.js` the lift breakdowns and the mechanic; `public/groups.js` families and friends; `public/wishes.js` the daily wishes; `public/events.js` the slalom race and the torchlight descent; `public/drive.js` driving the vehicles; `public/trash.js` the litter, the bins and the janitor; `public/missions.js` the missions and snow slides; `public/map.js` the resort map; `public/finds.js` things hidden to be found; `public/troll.js` the Troll Forest; `public/cave.js` the crystal cave; `public/seasons.js` Lucia, Christmas, winter break and Easter; `public/sky.js` Penguin Island and its balloons;
  `public/i18n.js` the English and Swedish text.

## Detail

The governor moves three dials, one at a time, by what is slowing the frame:

- **Render scale** on the device's pixel budget (2560x1440 on a desktop, 1920x1080 on a tablet, 1280x720 on a phone,
  in the screen's own shape).
- **Effect level** 0-8: finer to coarser shadows (a softer filter with fewer samples), ambient occlusion off, a
  detail bias, bloom off, a lighter tilt-shift blur, shadows off, and the lowest detail everywhere with no blur. Each
  level's shaders are compiled for it, so what it turns off costs nothing; without ambient occlusion the scene writes
  colour alone. The last level draws straight to the screen, with no shadow pass, no off-screen pictures and only the
  three sides of each box that can face the camera. A tablet has two more steps below half resolution, for an old one
  like an iPad Air 2, and climbs among the last steps at most once in 20 s: each change of size is a long frame. At night the
  twelve lamps nearest the camera (and headlamps) light the snow: six from level 4, none from level 7; by day the
  shaders without them run. The night version is compiled in the background during the day
  (`KHR_parallel_shader_compile`), so nightfall doesn't freeze the game while it compiles. The snow's corduroy
  stripes thin out from level 5 and go at level 8.
- **CPU level** 0-3: 180, 120 or 80 guests on the slopes, simpler far guests, less snowfall and fewer particles.

Detail follows size on screen. The static scene is cut into 32 m squares; each frame draws only the squares in view
(and only those in the light's box for the shadow map), each with 12-, 7- or 5-sided round shapes and, far away,
without the studs (these in squares of 16 m, so a near one doesn't bring far ones along). Each square keeps its pieces largest first, so a frame draws only those that cover at least a
pixel on screen (1.5, 2 and 2.5 px at the lower effect levels; twice that in the shadow map). Moving things (guests,
chairs, gondolas, the train, toys) get the same three levels piece by piece each frame, from each piece's own distance.
Guests out of view are skipped; far ones are a few boxes, very far ones two. So are the toys, the star trails, the
animals and the ski patrol out of view; far stars and patrollers are one or two pieces. The labels over the guests
are a pool of elements moved each frame, not new HTML.

## Run

```sh
npm start             # http://localhost:8080  (PORT, HOST, TOYS_FILE)
npm run dev           # reads files from disk on each request
npm test
```

No dependencies to install; Node 20+ (the tests use Node 22's WebSocket for two headless players).

## Docker

```sh
PUBLIC_URL=http://$(ipconfig getifaddr en0):8642 GIT_COMMIT=$(git rev-parse HEAD) GIT_BRANCH=$(git rev-parse --abbrev-ref HEAD) docker compose up -d --build
```

`GIT_COMMIT` and `GIT_BRANCH` are the build shown at the foot of ⚙️ (`build main · 1a2b3c4`; `GET /api/status`).
Run from a checkout, the server reads them from `.git` itself; the image has none, so they're build args.

This runs in Docker or [OrbStack](https://orbstack.dev) on a Mac. Other devices on the network open the `PUBLIC_URL`
address, which ⚙️ also shows under "Play together" (in a container the server can't find it itself). On the Mac, OrbStack
also serves it at https://brickslope.orb.local. `PORT=9000` (and `:9000` in `PUBLIC_URL`) changes the port.

Or `docker build -t brickslope . && docker run -p 8642:8080 brickslope`. Health check: `GET /healthz`.
The toys on the snow and what has been built with stars are kept in the `toys` volume. A reverse proxy needs to pass WebSocket upgrades on `/ws`.

Browsers only treat it as an installable, offline app over HTTPS (or on `localhost`), so put it behind your usual
TLS reverse proxy when you host it.

## Controls

| | Keyboard / mouse | Touch | Gamepad |
|---|---|---|---|
| Overview | drag to pan, wheel zoom, Q/E rotate (or the ⟲ ⟳ + − buttons), click a guest or a toy button then the snow, M map, Esc drop the toy | drag, pinch and twist, tap a guest or a toy button then the snow | left stick pan, right stick turn/zoom, A ride, X put a toy in the middle, Y find a fallen guest, View map |
| Riding | A/D steer, W go, S stop, E help, B walk / skis on, F snowball, M map, Esc back | stick, Go, Stop, 🥾, tap the snow to throw a snowball, the big orange button to help | left stick, RT go, LT stop, A help, X snowball, B back, View map |

## fieldkit subtree

```sh
git subtree pull --prefix fieldkit https://github.com/sittzon/fieldkit.git main --squash   # update the engine
```

`npm run icons` redraws the app icons.
