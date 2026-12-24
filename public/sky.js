// Brickslope Penguin Island: a little island of its own, floating in the sky east of the resort, for the day someone
// wonders what that big penguin over the village is.
//   the balloons  two of them, shaped like penguins, go between a dock by the village and the island, one up as the
//                 other comes down (on the lifts' clock, so everyone playing together sees them in the same place).
//                 Three seats. Ride up to the dock and press 🎈; if they are both away you wait half a minute at most.
//   the island    a hill, a frozen pond, an ice castle and an igloo. The ground itself is game.js's (SKY: skyH, skyIn),
//                 so walking, skiing and snowballs work as they do at home.
//   the penguins  ten: they waddle about, climb the hill and slide down it on their bellies, and gather for fish. Walk up
//                 to one and it follows you; with five in line it is a penguin parade. 🐧 on top of the hill: the slide.
//   at night      northern lights over the island, to be seen from the whole resort.
// A few guests take the balloon too. Whoever leaves their skier up there (⛰️ Back) has it come home by itself.
// Each device has its own penguins and visitors, like its own animals.
// Classic script, loaded after seasons.js. game.js builds the still parts with SKYISLE.build(o), and calls
// SKYISLE.update(dt), .draw(cam), .nearby(g), .keep(g) (a rider let go), and .eye(g) (the view from a balloon).
'use strict';
const SKYISLE = (() => {
  const KEY = 'brickslope.sky', [CX, CZ] = SKY.c;
  const DOCK = [SKY.dock, [CX - 13.2, CZ + 2]], DWELL = 12, FLY = 20, HALF = DWELL + FLY, N = 10;
  const TOP = SKY.top, POND = SKY.pond, CASTLE = [CX - 2.5, CZ - 10], IGLOO = [CX + 11, CZ + 6.5], FISH = [CX - 7.5, CZ + 4.5];
  const COL = {
    ink: hex('#20283A'), belly: hex('#F7F7F2'), beak: hex('#FF9F1C'), ice: hex('#BFE3F5'), iceD: hex('#8CC8E8'), iceB: hex('#5FA8D6'), rock: hex('#8C939C'), rock2: hex('#7B828B'), dirt: hex('#8A5A3B'), dirt2: hex('#7A4E33'),
    fish: hex('#6FB7E9'), basket: hex('#B98145'), cheek: hex('#FF9DB0'),
  };
  const AUR = [['#4DFFB0', '#1FAE86', '#233C8C'], ['#46E6E0', '#2079B8', '#2B2F8A'], ['#C08BFF', '#6A43C8', '#2E2780']].map((l) => l.map(hex));   // (each curtain from its hem up)
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const at = (x, z, y = 0) => [x, hAt(x, z) + y, z];
  let seen = {}; try { seen = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* no storage */ }
  const first = (k) => { if (seen[k]) return false; seen[k] = 1; try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch { /* no storage */ } return true; };

  // ---------- the still parts ----------
  function build(o) {
    // the ground, a metre at a time: snow, the pond's ice, and rock down the sides
    const col = (x, z) => (skyIce(x, z) ? jit(COL.ice, x, z, .03) : jit(C.snow, x, z)), R = SKY.r + 3, H = (x, z) => skyH(x, z);
    const inC = (x, z) => skyIn(x + .5, z + .5, 0), keepM = TMT; TMT = TM;
    for (let x = Math.floor(CX - R); x < CX + R; x++) for (let z = Math.floor(CZ - R); z < CZ + R; z++) {
      if (!inC(x, z)) continue;
      const A = [x, H(x, z), z], B = [x + 1, H(x + 1, z), z], D = [x, H(x, z + 1), z + 1], E = [x + 1, H(x + 1, z + 1), z + 1], c = col(x + .5, z + .5), m = skyIce(x + .5, z + .5) ? MAT(.95, .05) : MAT(.35, 0, 1);
      tri(A, B, E, c, m); tri(A, E, D, c, m);
      // (the corners in the order that faces out; under the snow's edge, rows of bricks as on the big island)
      for (const [dx, dz, a, b, n] of [[1, 0, B, E, [1, 0, 0]], [-1, 0, D, A, [-1, 0, 0]], [0, 1, E, D, [0, 0, 1]], [0, -1, A, B, [0, 0, -1]]]) {
        if (inC(x + dx, z + dz)) continue;
        const y1 = Math.min(a[1], b[1]) - .3, mx = (a[0] + b[0]) / 2 - n[0] * .3, mz = (a[2] + b[2]) / 2 - n[2] * .3;
        quad(a, b, [b[0], y1, b[2]], [a[0], y1, a[2]], C.snow, MAT(.35, 0, 1), n);
        for (let k = 0, y = y1; y > SKY.y - 3.2; y -= 1.1, k++) W.box([mx, y - .55, mz], n[0] ? [.6, 1.1, 1] : [1, 1.1, .6], jit([COL.rock, COL.rock2, COL.dirt, COL.dirt2][(k > 1 ? 2 : 0) + (x * 3 + z * 5 + k) % 2], x + k, z, .06), MAT(.35));
      }
    }
    TMT = keepM;
    // the underside: smaller and smaller steps of rock, stone icicles, and a cloud or two round it
    const r = mulberry32(515);
    for (let k = 0; k < 4; k++) { const rr = SKY.r * (.98 - k * .23), y = SKY.y - 3.6 - k * 1.9, S = 2.6; for (let x = -rr; x <= rr; x += S) for (let z = -rr; z <= rr; z += S) { const d = Math.hypot(x, z); if (d > rr || (d < rr - S * 2.4 && k < 3)) continue; W.box([CX + x, y - .1, CZ + z], [S, 2.4, S], jit([COL.rock, COL.dirt, COL.dirt2, COL.dirt][k], x, z, .06), MAT(.35)); } }
    for (let i = 0; i < 9; i++) { const a = r() * 6.283, d = r() * 6, h = 2 + r() * 4; W.cone([CX + Math.cos(a) * d, SKY.y - 10.2 - h / 2, CZ + Math.sin(a) * d], [1.6 + r(), h, 1.6 + r()], COL.dirt2, MAT(.35), rX(Math.PI)); }
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + .4, d = SKY.r + 3 + r() * 5, y = SKY.y - 5 - r() * 5; for (let j = 0; j < 6; j++) { const s = 1.6 + r() * 2.2; W.sph([CX + Math.cos(a) * d + (r() - .5) * 7, y + (r() - .3) * 1.2, CZ + Math.sin(a) * d + (r() - .5) * 7], [s * 1.5, s, s * 1.4], C.white, MAT(.05, .15), I3, false); } }
    // the docks: a round wooden deck with steps of colour, and a signpost with a penguin's face
    DOCK.forEach((p, i) => {
      const g = new Grp(at(p[0], p[1]), rY(Math.atan2(DOCK[1 - i][0] - p[0], DOCK[1 - i][1] - p[1])));
      g.cyl([0, .12, 0], [5.2, .3, 5.2], C.wood2, MAT(.5)); g.cyl([0, .29, 0], [4.4, .06, 4.4], C.wood, MAT(.5));
      for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283 + .2; g.sph([Math.sin(a) * 2.45, .42, Math.cos(a) * 2.45], [.26, .26, .26], k % 2 ? C.yellow : C.red, MAT(.8)); }
      g.cyl([-2.9, 1.2, -.6], [.16, 2.6, .16], C.wood, MAT(.5)); const s = g.sub([-2.9, 2.75, -.6], rY(-Math.atan2(DOCK[1 - i][0] - p[0], DOCK[1 - i][1] - p[1]) + Math.PI / 4)); s.box([0, 0, 0], [1.3, 1.2, .14], C.azure, MAT(.6)); face(s, [0, -.02, .1], .95); face(s.sub([0, 0, 0], rY(Math.PI)), [0, -.02, .1], .95);
      g.cyl([2.9, 1.1, -.8], [.1, 2.2, .1], C.dgrey, MAT(.8)); g.sph([2.9, 2.3, -.8], [.34, .34, .34], C.warm, MAT(.6, o.golden ? 3 : .3), I3, false); if (o.game) lit(g.at([2.9, 2.1, -.8]), 7);
    });
    // the slide: a blue groove from the top of the hill to the pond
    for (let u = 0; u < 1; u += .045) { const p = slideAt(u), q = slideAt(u + .045), L = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), g = new Grp(vmix(p, q, .5), m3mul(rY(Math.atan2(q[0] - p[0], q[2] - p[2])), rX(-Math.atan2(q[1] - p[1], Math.hypot(q[0] - p[0], q[2] - p[2]))))); g.box([0, .03, 0], [1.5, .1, L + .1], COL.iceD, MAT(1, .1)); for (const s of [-1, 1]) g.box([s * .85, .14, 0], [.28, .34, L + .12], C.white, MAT(.35, 0, 1)); }
    { const p = at(TOP[0], TOP[1]); for (const s of [-1, 1]) W.cyl([p[0] + s * 1.2, p[1] + 1.2, p[2] - s * .7], [.12, 2.6, .12], C.red, MAT(.7)); wbeam([p[0] - 1.2, p[1] + 2.4, p[2] + .7], [p[0] + 1.2, p[1] + 2.4, p[2] - .7], .5, C.yellow, MAT(.7)); }
    // the ice castle: four towers, walls with a gate, a taller keep
    { const g = new Grp(at(CASTLE[0], CASTLE[1]), rY(.25)), M = MAT(.95, .12);
      for (const [x, z] of [[-3, -2.4], [3, -2.4], [-3, 2.4], [3, 2.4]]) { g.cyl([x, 1.7, z], [1.7, 3.4, 1.7], COL.ice, M); g.cone([x, 4.3, z], [2, 2, 2], COL.iceB, M); g.sph([x, 5.4, z], [.24, .24, .24], C.yellow, MAT(.9, 1)); g.box([x, 2.2, z + (z > 0 ? .84 : -.84)], [.34, .6, .08], C.warm, MAT(.6, o.golden ? 2.4 : .4), I3, false); }
      for (const [x, z, w, d] of [[0, -2.4, 5, .8], [-3, 0, .8, 4], [3, 0, .8, 4]]) g.box([x, 1.1, z], [w, 2.2, d], COL.iceD, M);
      for (const s of [-1, 1]) g.box([s * 1.75, 1.1, 2.4], [1.7, 2.2, .8], COL.iceD, M); g.box([0, 2.3, 2.4], [2.2, .7, .8], COL.ice, M);
      g.cyl([0, 2.6, -.8], [2.4, 5.2, 2.4], COL.ice, M); g.cone([0, 6.4, -.8], [2.8, 2.6, 2.8], COL.iceB, M); g.cyl([0, 8.3, -.8], [.07, 1.5, .07], C.dgrey, MAT(.8)); g.box([.5, 8.7, -.8], [.95, .55, .05], C.red, MAT(.6)); for (const s of [-1, 0, 1]) g.box([s * .62, 3.6, .3 - Math.abs(s) * .16], [.3, .7, .1], C.warm, MAT(.6, o.golden ? 2.4 : .4), rY(s * .5), false); if (o.game) lit(g.at([0, 2.5, 4]), 8); }
    // the igloo, a barrel of fish, and a few little trees
    { const g = new Grp(at(IGLOO[0], IGLOO[1]), rY(-2.2)); g.sph([0, 0, 0], [4, 4, 4], C.white, MAT(.4, 0, 1)); for (let i = 0; i < 4; i++) g.cyl([0, .3 + i * .45, 0], [4.03 * Math.cos(Math.asin(Math.min(1, (.3 + i * .45) / 2))), .05, 4.03 * Math.cos(Math.asin(Math.min(1, (.3 + i * .45) / 2)))], COL.iceD, MAT(.5)); g.cyl([0, .55, 2.1], [1.5, 1.3, 1.5], C.white, MAT(.4, 0, 1), rX(Math.PI / 2)); g.cyl([0, .5, 2.78], [1.05, .04, 1.05], C.black, MAT(.3), rX(Math.PI / 2)); if (o.game) lit(g.at([0, 1, 3.4]), 5); }
    { const g = new Grp(at(FISH[0], FISH[1])); g.cyl([0, .5, 0], [1, 1, 1], C.wood2, MAT(.5)); for (const y of [.2, .8]) g.cyl([0, y, 0], [1.05, .1, 1.05], C.dgrey, MAT(.8)); for (let i = 0; i < 6; i++) fish(g.sub([Math.sin(i * 1.1) * .26, 1.08, Math.cos(i * 1.7) * .26], m3mul(rY(i * 1.3), rX(-1))), i); }
    for (const [dx, dz, s] of [[-8, -7, 1], [-10.5, -4.5, .8], [5, -12.5, .9], [13.5, 1, .8], [7.5, 12.5, 1], [-6.5, 11.5, .9], [-9.5, 9, .7]]) tree(CX + dx, skyH(CX + dx, CZ + dz) - .1, CZ + dz, s);
  }
  // what can't be walked through (treeHit's circles)
  function solids() {
    const out = [[IGLOO[0], IGLOO[1], 5.4], [FISH[0], FISH[1], 1.3]], c = Math.cos(.25), s = Math.sin(.25);
    for (const [x, z, r] of [[-3, -2.4, 2.4], [3, -2.4, 2.4], [-3, 2.4, 2.4], [3, 2.4, 2.4], [0, -.8, 3.4], [-1.5, -2.4, 1.6], [1.5, -2.4, 1.6], [-3, 0, 1.6], [3, 0, 1.6], [-1.9, 2.4, 1.5], [1.9, 2.4, 1.5]]) out.push([CASTLE[0] + x * c + z * s, CASTLE[1] - x * s + z * c, r]);
    for (const t of out) { const k = Math.floor(t[0]) + ',' + Math.floor(t[1]); if (!G.TH.has(k)) G.TH.set(k, []); G.TH.get(k).push(t); }
  }

  // a penguin's face, on a sign or a balloon
  function face(g, p, s) {
    const q = (x, y, z) => [p[0] + x * s, p[1] + y * s, p[2] + z * s];
    g.sph(q(0, 0, 0), [.95 * s, 1 * s, .22 * s], COL.ink, MAT(.7)); for (const e of [-1, 1]) { g.sph(q(e * .17, .04, .07), [.42 * s, .56 * s, .16 * s], COL.belly, MAT(.7)); g.sph(q(e * .17, .1, .15), [.11 * s, .13 * s, .06 * s], C.black, MAT(1)); g.sph(q(e * .3, -.1, .13), [.12 * s, .08 * s, .05 * s], COL.cheek, MAT(.5)); }
    g.sph(q(0, -.2, .07), [.56 * s, .4 * s, .16 * s], COL.belly, MAT(.7)); g.cone(q(0, -.06, .2), [.2 * s, .24 * s, .14 * s], COL.beak, MAT(.8), rX(Math.PI / 2));
  }
  function fish(g, i) { g.sph([0, 0, 0], [.16, .2, .5], i % 2 ? COL.fish : COL.beak, MAT(.9)); g.cone([0, 0, -.3], [.24, .22, .06], i % 2 ? COL.fish : COL.beak, MAT(.9), rX(Math.PI / 2)); g.sph([.07, .04, .16], [.05, .05, .05], C.black, MAT(1)); }

  // ---------- the balloons ----------
  // where balloon k is: { at: 0 (the resort), 1 (the island) or -1, left: seconds more at the dock, u: how far up, p }
  const B = [{ riders: [null, null, null] }, { riders: [null, null, null] }];
  const y0 = () => hAt(DOCK[0][0], DOCK[0][1]) + .35, y1 = () => hAt(DOCK[1][0], DOCK[1][1]) + .35;
  function placeAt(u) { const k = ease(u), a = y0(), b = y1(); return [mix(DOCK[0][0], DOCK[1][0], k), a + (b + 2.5 - a) * ease(Math.min(1, u / .85)) - 2.5 * ease(Math.max(0, (u - .85) / .15)), mix(DOCK[0][1], DOCK[1][1], k)]; }
  function balloonAt(k) {
    const t = ((((G.liftT || 0) + k * HALF) % (2 * HALF)) + 2 * HALF) % (2 * HALF), s = t < HALF ? 0 : 1, v = t - s * HALF;
    const u = v < DWELL ? s : s ? 1 - (v - DWELL) / FLY : (v - DWELL) / FLY, p = placeAt(u);
    // (each swings out to its own side on the way, so they pass each other with room to spare; and sways a little)
    if (v >= DWELL) { const m = Math.sin(u * Math.PI), o = (s ? -6 : 6) * m; p[0] += Math.cos(YAW) * o + Math.sin(G.t * .7 + k) * .25 * m; p[2] += -Math.sin(YAW) * o + Math.cos(G.t * .6 + k) * .25 * m; }
    return { at: v < DWELL ? s : -1, left: DWELL - v, u, up: !s, p };
  }
  const YAW = Math.atan2(DOCK[1][0] - DOCK[0][0], DOCK[1][1] - DOCK[0][1]);
  const seatOf = (S, i) => { const a = YAW + [Math.PI, .9, -.9][i], r = .5; return [S.p[0] + Math.sin(a) * r, S.p[1] + .14, S.p[2] + Math.cos(a) * r]; };
  // seconds until one is at dock d (0: there now, with time to get in)
  function eta(d) { let m = 1e9; for (const b of B) { const S = b.S; if (S.at === d && S.left > 1.2) return 0; const t = ((((G.liftT || 0) + B.indexOf(b) * HALF) % (2 * HALF)) + 2 * HALF) % (2 * HALF); m = Math.min(m, ((d * HALF - t) % (2 * HALF) + 2 * HALF) % (2 * HALF)); } return m; }
  function board(g, d) {
    const k = B.findIndex((b) => b.S.at === d && b.S.left > 1.2 && (g.ctrl || b.riders.includes(null))); if (k < 0) return false;
    let i = g.ctrl ? 0 : [1, 2, 0].find((j) => !B[k].riders[j]); if (i == null) return false;
    const was = B[k].riders[i]; if (was && was !== g) { const j = B[k].riders.indexOf(null); if (j >= 0) B[k].riders[j] = was; else { was.sky = { ph: 'toDock', at: d }; } }   // (the player always gets the front seat)
    if (g.ctrl) { if (G.pl.sled) SLEDS.drop(g); G.pl.walk = false; g.walking = false; G.pl.v = 0; G.pl.pushK = 0; walkButton(); }
    B[k].riders[i] = g; g.state = 'sky'; g.sky = { ph: 'fly', k, from: d }; g.skyMv = false; g.arms = null;
    if (g.ctrl) { want = false; emit('whoosh', g.pos); toast(tr(d ? '🎈 Home to the resort!' : '🎈 Up, up and away!')); }
    return true;
  }
  function land(g, d) {
    const p = DOCK[d], a = YAW + (d ? 0 : Math.PI) + (g.ctrl ? 0 : (g.id % 3 - 1) * .7), far = d ? 5.4 : 3.6, x = p[0] + Math.sin(a) * far, z = p[1] + Math.cos(a) * far;   // (on the island: past the reach of the way home's button)
    g.pos = at(x, z); g.yaw = a; g.sky = null;
    if (g.ctrl) {
      if (!d) { g.pos = at(p[0] + 1.8, p[1] + 4.6); g.yaw = Math.atan2(62 - g.pos[0], 61 - g.pos[2]); }   // (beside the dock, looking at the village, the balloon out of the way)
      g.state = 'player'; G.pl.v = 0; G.pl.eyeY = null; if (d) { setWalk(true, true); arrive(g); } else toast(tr('🎿 Skis on!'));
      emit('place', g.pos);
    } else if (d) { g.state = 'sky'; g.sky = { ph: 'roam', at: 1, T: 35 + Math.random() * 40, rest: 0 }; feel(g, '🐧'); }
    else if (G.night && !g.owl && goInside(g, 'bed')) { /* in for the night */ } else { g.skyMv = false; joinQueue(g, nearestLift(g.pos)); }
  }
  function arrive(g) {
    WISHES.note('sky');
    if (first('here')) { TOYS.give(10, tr('🐧 You found Penguin Island!'), g.pos); emit('yay', g.pos); } else toast(tr('🐧 Welcome back to Penguin Island!'));
    for (const q of PG) if (q.mode === 'roam') { q.hop = G.t + 2.5; q.to = null; }
  }

  // ---------- the penguins ----------
  const PG = [], trail = []; let paraded = -1e9, feedT = -1e9, fishes = [], reactT = 0;
  const free = (x, z, m = 1.5) => skyIn(x, z, m) && !treeHit(x, z) && Math.hypot(x - DOCK[1][0], z - DOCK[1][1]) > 3.2;
  function spot() { for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * SKY.r, x = CX + Math.cos(a) * d, z = CZ + Math.sin(a) * d; if (free(x, z, 2)) return [x, z]; } return [POND[0], POND[1]]; }
  const slideAt = (u) => { const x = mix(TOP[0], POND[0], u), z = mix(TOP[1], POND[1], u); return [x, skyH(x, z) + .03, z]; };
  function hatch() { for (let i = 0; i < N; i++) { const s = spot(); PG.push({ i, p: at(s[0], s[1]), yaw: Math.random() * 6, s: i === 9 ? .62 : .85 + (i % 4) * .1, mode: 'roam', to: null, wait: Math.random() * 4, hop: 0, v: 0, u: 0 }); } }
  // a step toward a point, round what is in the way
  function waddle(q, x, z, v, dt) {
    const dx = x - q.p[0], dz = z - q.p[2], d = Math.hypot(dx, dz); if (d < .25) { q.v = 0; return true; }
    let a = Math.atan2(dx, dz); const st = Math.min(d, v * dt);
    for (const o of [0, .6, -.6, 1.2, -1.2, 1.9, -1.9]) { const nx = q.p[0] + Math.sin(a + o) * st, nz = q.p[2] + Math.cos(a + o) * st; if (skyIn(nx, nz, 1) && !treeHit(nx, nz)) { q.p = at(nx, nz); a += o; q.v = v; q.yaw = angLerp(q.yaw, a, Math.min(1, dt * 7)); return false; } }
    q.v = 0; return true;
  }
  function penguins(dt) {
    const me = G.sel && G.mode === 'fps' && G.sel.state === 'player' && onSky(G.sel.pos[0], G.sel.pos[2]) ? G.sel : null;
    if (me) { const l = trail[0]; if (!l || flat(l, me.pos) > .3) { trail.unshift([...me.pos]); if (trail.length > 90) trail.pop(); } } else trail.length = 0;
    const line = PG.filter((q) => q.mode === 'follow').sort((a, b) => a.n - b.n);
    if (!me && line.length) { for (const q of line) { q.mode = 'roam'; q.to = null; q.wave = G.t + 5; } }
    for (const q of PG) {
      if (q.mode === 'follow' && me) {
        const n = line.indexOf(q), j = Math.min(trail.length - 1, Math.round((n * .95 + 1.3) / .32)), t = trail[j]; if (!t) continue;
        const d = Math.hypot(t[0] - q.p[0], t[2] - q.p[2]); if (d > .3) waddle(q, t[0], t[2], Math.min(6, 1 + d * 2.2), dt); else { q.v = 0; q.yaw = angLerp(q.yaw, Math.atan2(me.pos[0] - q.p[0], me.pos[2] - q.p[2]), Math.min(1, dt * 4)); }
        continue;
      }
      // someone comes close: it says hello, and tags along
      if (me && q.mode === 'roam' && flat(q.p, me.pos) < 2.6 && G.t > (q.shy || 0)) {
        q.mode = 'follow'; q.n = G.t; q.hop = G.t + .9; emit('penguin', q.p); TOYS.puff(add(q.p, [0, .9, 0]), 4, .8, 1.5);
        const n = line.length + 1; line.push(q);
        if (n === 5 && G.t - paraded > 120) { paraded = G.t; WISHES.note('parade'); TOYS.give(first('parade') ? 6 : 2, tr('🐧 A penguin parade!'), me.pos); emit('yay', me.pos); for (const o of line) o.hop = G.t + 3; }
        else if (n === N) { TOYS.give(5, tr('🐧 All the penguins are in your parade!'), me.pos); emit('yay', me.pos); for (const o of line) o.hop = G.t + 4; }
        else toast(tr(n === 1 ? '🐧 A penguin follows you!' : '🐧 {n} penguins follow you!', { n }));
        continue;
      }
      if (q.mode === 'fish') { const f = fishes[q.f]; if (!f) { q.mode = 'roam'; q.to = null; continue; } if (G.t > f.land && waddle(q, f.p[0], f.p[2], 2.6, dt)) { if (!f.gone) { f.gone = G.t; q.hop = G.t + 2; emit('penguin', q.p); } if (G.t > f.gone + 2) { q.mode = 'roam'; q.to = null; } } continue; }
      if (q.mode === 'slide') { q.u += dt * (.12 + q.u * .75); q.p = slideAt(Math.min(1, q.u)); q.yaw = Math.atan2(POND[0] - TOP[0], POND[1] - TOP[1]) + (q.u > .85 ? (q.u - .85) * 14 : 0); if (q.u >= 1.25) { q.mode = 'roam'; q.to = null; q.wait = 1; q.hop = G.t + .7; } continue; }
      // on its own: off to somewhere, a rest there, now and then up the hill for a slide
      if (q.wait > 0) { q.wait -= dt; q.v = 0; continue; }
      if (!q.to) { q.hill = Math.random() < .35; q.to = q.hill ? [TOP[0] + (Math.random() - .5), TOP[1] - .5] : spot(); q.due = G.t + 25; }
      if (waddle(q, q.to[0], q.to[1], .95 * q.s, dt) || G.t > q.due) { if (q.hill && flat(q.p, [TOP[0], 0, TOP[1]]) < 1.6) { q.mode = 'slide'; q.u = 0; } else q.wait = 1 + Math.random() * 5; q.to = null; }
    }
    for (const f of fishes) if (f.gone && G.t > f.gone + 3) f.dead = true;
    if (fishes.length && fishes.every((f) => f.dead)) fishes = [];
  }
  function feed(g) {
    g.waveT = 1.5; feedT = G.t; fishes = []; emit('whoosh', g.pos);
    const l = PG.filter((q) => q.mode !== 'slide').sort((a, b) => flat(a.p, g.pos) - flat(b.p, g.pos)).slice(0, 6);
    l.forEach((q, i) => { let x, z, k = 0; do { const a = i / 6 * 6.283 + Math.random(), d = 2.6 + Math.random() * 2.2; x = FISH[0] + Math.sin(a) * d; z = FISH[1] + Math.cos(a) * d; } while (!free(x, z) && k++ < 12); fishes.push({ from: add(g.pos, [0, 1.3, 0]), p: at(x, z, .1), t: G.t + i * .15, land: G.t + i * .15 + .9 }); q.mode = 'fish'; q.f = i; });
    WISHES.note('fish'); TOYS.give(1, tr('🐟 Yum! The penguins love fish.'), g.pos);
  }
  // on your belly down the hill
  function slide(g) { if (G.pl.walk) setWalk(false, true); g.state = 'sky'; g.sky = { ph: 'slide', u: 0 }; G.pl.v = 0; emit('whoosh', g.pos); }

  // ---------- everyone up here ----------
  let want = false, ready = false, guestT = 5, glide = 0;
  // up over the roofs (until then the usual view, which finds its own way past the houses)
  const over = (g) => { if (!g || g.state !== 'sky' || !g.sky || g.sky.ph !== 'fly') return false; const S = B[g.sky.k].S; return S.at === 1 - g.sky.from || (g.sky.from ? S.at < 0 : S.u > .1); };
  const docked = (d) => B.some((b) => b.S.at === d && b.S.left > 1.2);
  function step(g, dt) {
    const s = g.sky;
    if (!s) { g.state = 'player'; return; }
    if (g.ctrl && ['toDock', 'wait', 'roam'].includes(s.ph)) { g.state = 'player'; g.sky = null; g.skyMv = false; if (onSky(g.pos[0], g.pos[2])) setWalk(true, true); return; }
    if (s.ph === 'fly') {
      const b = B[s.k], i = b.riders.indexOf(g); if (i < 0) { s.ph = 'toDock'; s.at = s.from; return; }
      g.pos = seatOf(b.S, i); g.yaw = angLerp(g.yaw, YAW + (s.from ? Math.PI : 0), Math.min(1, dt * 2));
      if (b.S.at === 1 - s.from) { b.riders[i] = null; land(g, 1 - s.from); }
    } else if (s.ph === 'slide') {
      s.u += dt * (.14 + s.u * .8); g.pos = slideAt(Math.min(1, s.u)); g.yaw = Math.atan2(POND[0] - TOP[0], POND[1] - TOP[1]) + (s.u > .85 ? (s.u - .85) * 12 : 0);
      if (s.u >= 1.3) { g.sky = null; if (g.ctrl) { g.state = 'player'; G.pl.v = 0; setWalk(true, true); TOYS.give(1, tr('🐧 Wheee! Just like a penguin!'), g.pos); emit('yay', g.pos); } else g.sky = { ph: 'roam', at: 1, T: 15, rest: 1 }; for (let i = 0; i < 2; i++) TOYS.puff(g.pos, 10, 1.5, 2); }
    } else if (s.ph === 'roam') {
      s.T -= dt; if (s.rest > 0) { s.rest -= dt; g.skyMv = false; if (s.rest <= 0) s.to = null; return; }
      if (s.T <= 0) { s.ph = 'toDock'; s.at = 1; return; }
      if (!s.to) { s.to = spot(); s.due = G.t + 14; }
      g.skyMv = true; const o = { p: g.pos, yaw: g.yaw }; if (waddle(o, s.to[0], s.to[1], 1.5, dt) || G.t > s.due) { s.rest = 2 + Math.random() * 5; feel(g, ['😍', '🐧', '📸'][Math.floor(Math.random() * 3)]); } g.pos = o.p; g.yaw = o.yaw;
    } else if (s.ph === 'toDock') {
      const p = DOCK[s.at], o = { p: g.pos, yaw: g.yaw }, t = [p[0] + (s.at ? 2 : -2), p[1] + (g.id % 3 - 1) * .8]; g.skyMv = true;
      if (s.at ? waddle(o, t[0], t[1], 1.8, dt) : stepTo(g, [t[0], 0, t[1]], 2.6, dt)) { s.ph = 'wait'; g.skyMv = false; }
      if (s.at) { g.pos = o.p; g.yaw = o.yaw; }
    } else if (s.ph === 'wait') { g.yaw = angLerp(g.yaw, YAW + (s.at ? Math.PI : 0), Math.min(1, dt * 3)); board(g, s.at); }
  }
  function update(dt) {
    if (!ready) { ready = true; solids(); hatch(); }
    B.forEach((b, k) => { b.S = balloonAt(k); b.riders = b.riders.map((g) => (g && g.state === 'sky' && g.sky && !g.remote ? g : null)); });
    for (const g of G.guests) if (g.state === 'sky' && !g.remote) step(g, dt);
    const me = G.sel && G.mode === 'fps' && G.sel.state === 'player' ? G.sel : null;
    if (want) { const d = me ? DOCK.findIndex((p) => Math.hypot(p[0] - me.pos[0], p[1] - me.pos[2]) < 5.5) : -1; if (d < 0) want = false; else if (docked(d)) board(me, d); }
    glide = clamp(glide + (over(G.sel) ? dt : -dt) / 1.8, 0, 1);
    penguins(dt);
    // a guest or two from the village comes along
    if ((guestT -= dt) <= 0) {
      guestT = 9;
      if (!G.night && G.guests.filter((g) => g.state === 'sky').length < 3) {
        const c = G.guests.filter((g) => !g.ctrl && !g.remote && !g.hiding && !g.grp && g.id < G.crowd && (g.state === 'queue' || g.state === 'toQueue') && Math.hypot(g.pos[0] - DOCK[0][0], g.pos[2] - DOCK[0][1]) < 34);
        const g = c[Math.floor(Math.random() * c.length)]; if (g) { unqueue(g); g.state = 'sky'; g.sky = { ph: 'toDock', at: 0 }; feel(g, '🎈'); }
      }
    }
  }
  function nearby(g) {
    const [x, , z] = g.pos;
    for (let d = 0; d < 2; d++) if (Math.hypot(DOCK[d][0] - x, DOCK[d][1] - z) < 4.6) {
      const t = eta(d);
      if (t === 0) return { type: 'sky', label: tr(d ? '🎈 Fly home' : '🎈 Fly to Penguin Island!'), run() { board(g, d); } };
      return { type: 'sky', label: want ? tr('⏳ Coming in {n} s', { n: Math.ceil(t) }) : tr('🎈 Wait for the balloon'), run() { want = !want; if (want) toast(tr('🎈 The balloon is on its way!')); } };
    }
    if (!onSky(x, z)) return null;
    if (Math.hypot(FISH[0] - x, FISH[1] - z) < 2.6 && G.t - feedT > 6) return { type: 'fish', label: tr('🐟 Feed the penguins'), run() { feed(g); } };
    if (Math.hypot(TOP[0] - x, TOP[1] - z) < 2.6) return { type: 'slide', label: tr('🐧 Slide on your belly!'), run() { slide(g); } };
    return null;
  }
  // a rider let go up here: it finds its own way home
  function keep(g) {
    if (g.state === 'sky') return true;
    if (!onSky(g.pos[0], g.pos[2])) return false;
    g.state = 'sky'; g.sky = { ph: 'roam', at: 1, T: 8, rest: 1 }; g.arms = null; return true;
  }
  // the view from a balloon: from far enough behind to see the whole penguin, blended with the usual one (k)
  function eye(g) {
    const yaw = (G.pl.chYaw ?? g.yaw), F = add(g.pos, [0, 4.8, 0]), a = .1, d = innerWidth < innerHeight ? 23 : 19, e = add(F, [-Math.sin(yaw) * Math.cos(a) * d, Math.sin(a) * d, -Math.cos(yaw) * Math.cos(a) * d]);
    if (!onSky(e[0], e[2]) && e[0] < SKY.x) e[1] = Math.max(e[1], hAt(e[0], e[2]) + 1); else if (onSky(e[0], e[2])) e[1] = Math.max(e[1], hAt(e[0], e[2]) + 1);
    return { k: ease(glide), eye: e, yaw, pitch: -Math.atan2(e[1] - F[1], d) + .02 + G.pl.lookPitch * .5 };
  }

  // ---------- drawing ----------
  function penguin(q, far) {
    const s = q.s, sl = q.mode === 'slide' && q.u < 1.05, hop = q.hop > G.t ? Math.abs(Math.sin(G.t * 9 + q.i)) * .35 : 0, mv = q.v > .1 && !sl, w = mv ? Math.sin(G.t * 10 + q.i * 2) : 0;
    const g = new Grp(add(q.p, [0, hop + (sl ? .22 * s : 0), 0]), m3mul(rY(q.yaw), m3mul(rX(sl ? 1.45 : mv ? .08 : 0), rZ(w * .13)))), S = (v) => v.map((x) => x * s), M = MAT(.65);
    if (far) { g.sph(S([0, .5, 0]), S([.6, .95, .56]), COL.ink, M); g.sph(S([0, .46, .1]), S([.46, .74, .46]), COL.belly, M); return; }
    g.sph(S([0, .46, 0]), S([.64, .86, .58]), COL.ink, M); g.sph(S([0, .42, .09]), S([.5, .72, .48]), COL.belly, M); g.sph(S([0, .96, 0]), S([.48, .46, .46]), COL.ink, M);
    for (const e of [-1, 1]) { g.sph(S([e * .1, .98, .12]), S([.2, .26, .24]), COL.belly, M); g.sph(S([e * .1, 1.01, .23]), S([.07, .09, .05]), C.black, MAT(1)); g.sph(S([e * .16, .9, .19]), S([.08, .05, .05]), COL.cheek, MAT(.4)); }
    g.cone(S([0, .91, .28]), S([.13, .2, .1]), COL.beak, MAT(.8), rX(Math.PI / 2));
    const fl = q.wave > G.t || q.hop > G.t ? 1.9 + Math.sin(G.t * 14 + q.i) * .5 : sl ? 1.1 : .35 + (mv ? Math.abs(w) * .3 : 0);
    for (const e of [-1, 1]) { g.sub(S([e * .3, .66, 0]), rZ(e * fl)).box(S([0, -.2, 0]), S([.09, .44, .22]), COL.ink, M); g.box(S([e * .14, .04, .1 + (mv ? e * w * .12 : 0)]), S([.2, .08, .3]), COL.beak, MAT(.7)); }
  }
  function drawBalloon(k, px) {
    const S = B[k].S, g = new Grp(S.p, rY(YAW + Math.sin(G.t * .3 + k) * .1)), up = S.at < 0 && S.up;
    // basket and burner
    g.box([0, .05, 0], [2.1, .16, 2.1], COL.basket, MAT(.4)); for (const s of [-1, 1]) { g.box([s * 1.02, .42, 0], [.12, .8, 2.1], COL.basket, MAT(.4)); g.box([0, .42, s * 1.02], [2.1, .8, .12], COL.basket, MAT(.4)); g.box([s * 1.02, .84, 0], [.2, .12, 2.26], C.wood, MAT(.5)); g.box([0, .84, s * 1.02], [2.26, .12, .2], C.wood, MAT(.5)); }
    if (px > 4) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.beam([a * .98, .85, b * .98], [a * 1.5, 4.3, b * 1.5], .05, C.dgrey, MAT(.8), 'cyl');
    g.box([0, 2.7, 0], [.5, .35, .5], C.metal, MAT(.9)); if (up || (S.at >= 0 && S.left < 3) || Math.sin(G.t * .8 + k) > .75) { const f = .34 + Math.sin(G.t * 23) * .08; g.cone([0, 3.2, 0], [f, f * 2.6, f], C.orange, MAT(.9, 3.5), I3, false); }
    // the penguin itself, facing back the way the riders came from... and the other way too
    const glow = G.night ? .28 + (up ? .12 : 0) : 0, M = MAT(.55, glow);
    g.cyl([0, 4.35, 0], [2.6, .5, 2.6], COL.beak, M); g.sph([0, 7.7, 0], [7, 7.6, 7], k ? hex('#2F5D9B') : COL.ink, M); g.sph([0, 10.9, 0], [5.2, 4.8, 5.2], k ? hex('#2F5D9B') : COL.ink, M);
    for (const f of [1, -1]) {
      g.sph([0, 7.3, f * .62], [5.7, 6.3, 6], COL.belly, M); for (const e of [-1, 1]) { g.sph([e * 1.0, 11.1, f * 1.15], [2.2, 2.6, 3.1], COL.belly, M); g.sph([e * 1.0, 11.35, f * 2.55], [.75, .95, .4], C.black, MAT(.9)); g.sph([e * .85, 11.6, f * 2.72], [.22, .26, .16], C.white, MAT(.9, .5)); g.sph([e * 1.75, 10.35, f * 2.1], [.8, .5, .4], COL.cheek, M); }
      g.cone([0, 10.35, f * 3.05], [1.3, 1.6, 1], COL.beak, M, rX(f * Math.PI / 2));
    }
    const fl = .5 + Math.sin(G.t * (up ? 3 : 1.2) + k) * .22; for (const e of [-1, 1]) g.sub([e * 3.2, 9.2, 0], rZ(e * fl)).sph([0, -1.6, 0], [.8, 4, 2], k ? hex('#2F5D9B') : COL.ink, M);
    if (k) { g.cyl([0, 9.5, 0], [4.9, .7, 4.9], C.red, M); }   // (the blue one has a scarf)
  }
  function lights() {
    // three curtains of light behind the island, close strips side by side that wave: bright at the hem, fading into the night
    for (let b = 0; b < 3; b++) for (let i = 0; i < 40; i++) {
      const u = i / 39, a = 2.2 + u * 2 + b * .16, R = 27 + b * 5 + Math.sin(u * 9 + G.t * .4 + b * 2) * 2.2, e = Math.sin(u * Math.PI), y = SKY.y + 8.5 + b * 3 + Math.sin(u * 6 + G.t * .3 + b) * 1.6;
      const h = (5 + Math.sin(u * 13 + G.t * .7 + b * 2) * 1.8) * (.35 + .65 * e), k = (.4 + .6 * e) * (.8 + .2 * Math.sin(G.t * 1.1 + i * .6 + b)), x = CX + Math.sin(a) * R, z = CZ + Math.cos(a) * R, R3 = rY(a), w = R * 2 / 39 * 1.08;
      AUR[b].forEach((c, j) => W.box([x, y + h * [.09, .36, .77][j], z], [w, h * [.18, .36, .46][j], .05], c, MAT(.05, [.95, .6, .32][j] * k), R3, false));
    }
  }
  function draw(cam) {
    if (!ready || !B[0].S) return;
    const VW = viewOf(cam), scale = (p) => VW.k / Math.max(1, len(sub(p, cam.pos)));
    B.forEach((b, k) => { const c = add(b.S.p, [0, 6.5, 0]); if (sphereIn(VW.P, c, 8.5)) drawBalloon(k, scale(c)); });
    const mid = [CX, SKY.y + 2, CZ], px = scale(mid);
    if (G.night && sphereIn(VW.P, [CX, SKY.y + 14, CZ], 26)) lights();
    if (px < .8 || !sphereIn(VW.P, mid, SKY.r + 5)) return;
    for (const q of PG) { const s = scale(q.p); if (s > 2 && sphereIn(VW.P, add(q.p, [0, .5, 0]), 1.2)) penguin(q, s < 11); }
    fishes.forEach((f, i) => { if (f.gone || G.t < f.t) return; const u = Math.min(1, (G.t - f.t) / .9), p = vmix(f.from, f.p, u); p[1] += Math.sin(u * Math.PI) * 1.8; fish(new Grp(p, m3mul(rY(i * 1.3), rX(u < 1 ? G.t * 9 : 0))), i); });
  }
  MAP.addPlace({ id: 'sky', icon: '🐧', name: 'Penguin Island', at: () => DOCK[0], pin: () => [CX - 26, CZ - 2], fly: () => [CX, CZ], half: 16, near: 6 });
  return { build, update, draw, nearby, keep, eye, DOCK, dockP: () => at(DOCK[1][0], DOCK[1][1]), balloons: B, penguins: PG, board, slide, state: () => ({ want, glide }) };
})();
