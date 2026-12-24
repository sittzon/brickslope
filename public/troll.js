// Brickslope Troll Forest: the quiet valley between Brick Summit and North Peak, with a slow green run through it.
//   the trail    the last run in game.js's PISTES ('Troll Trail'): from the top of the village lift, winding down between
//                thick trees to a train stop of its own. A log gate at the top, lanterns that show the way at night,
//                toadstools, and a tunnel of snow bricks to ski through.
//   the troll    big, mossy and asleep in a clearing, with a little pine tree growing on its head. Tap it, tickle its
//                nose or hit it with a snowball: it wakes with a sneeze that blows the snow off the trees. After dark it
//                is awake, and waves back.
//   the gnomes   five of them hide beside the trail, somewhere new each morning (finds.js). One that is found goes home
//                to the fire in the clearing; when all five are there the troll wakes up and claps.
// Each device has its own troll and gnomes, like its own animals.
// Classic script, loaded after finds.js. game.js builds the still parts with TROLL.build(o), and calls TROLL.update(dt),
// TROLL.draw(cam), TROLL.hud(), TROLL.tap(x, y), TROLL.nearby(g) and TROLL.ball(p) (a snowball landing).
'use strict';
const TROLL = (() => {
  const KEY = 'brickslope.troll';
  const P = PISTES.find((p) => p.name === 'troll');
  const YAW = 1.05, at0 = TROLL_AT, HOME = [at0[0], 0, at0[1]];
  const fire = [at0[0] + Math.sin(YAW) * 4.1, at0[1] + Math.cos(YAW) * 4.1];
  const COL = {
    fur: hex('#6F6A58'), furD: hex('#57523F'), belly: hex('#A39A7E'), skin: hex('#B79C7B'), nose: hex('#C98F78'), moss: hex('#5E8C3A'), mossD: hex('#46702B'),
    hair: hex('#3F3A2E'), beard: hex('#EDEDE8'), gskin: hex('#F0C9A4'), stem: hex('#F3E9D8'), cap: hex('#D3262C'), ember: hex('#FF7A1A'),
  };
  const HATS = [C.red, C.green, C.blue, C.yellow, hex('#A855F7')];
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  let seen = false; try { seen = localStorage.getItem(KEY) === '1'; } catch { /* no storage */ }
  // mode: sleep, wake (opening its eyes, t from 0), sneeze, awake, clap
  const T = { mode: 'sleep', t: 0, up: 0, snow: 1, wave: 0, breath: 0, snoreT: 0, starDay: -1, starT: -1e9, reactT: 0 };
  let home = [];   // the gnomes that are found: { i, at }

  // a point beside the trail: along it (metres), and how far to the side
  const path = { s: P.s, c: null, len: 0 };
  { let l = 0; path.c = P.s.map((q, i) => (i ? (l += Math.hypot(q[0] - P.s[i - 1][0], q[1] - P.s[i - 1][1])) : 0)); path.len = l; }
  const beside = (d, lat) => { const a = pathAt(path, d), n = [-a.d[1], a.d[0]]; return { x: a.p[0] + n[0] * lat, z: a.p[1] + n[1] * lat, d: a.d, n }; };

  // ---------- the still parts ----------
  const TUNNEL = [39.5, 47];   // (metres along the trail: past the troll, so it doesn't hide it)
  function lantern(x, z, o, h = 1.7) {
    const y = hAt(x, z); W.box([x, y + h / 2, z], [.12, h, .12], C.wood, MAT(.4));
    W.box([x, y + h + .16, z], [.26, .32, .26], C.warm, MAT(.6, o.golden ? 2.6 : .4), I3, false);
    W.box([x, y + h + .36, z], [.36, .08, .36], C.dgrey, MAT(.7)); W.box([x, y + h + .43, z], [.34, .07, .34], C.white, MAT(.3, 0, 1));
    if (o.game) lit([x, y + h + .1, z], 6.5);
  }
  function toadstool(x, z, s) {
    const y = hAt(x, z) - .05; W.cyl([x, y + .3 * s, z], [.26 * s, .6 * s, .26 * s], COL.stem, MAT(.4)); W.sph([x, y + .62 * s, z], [.95 * s, .6 * s, .95 * s], COL.cap, MAT(.8, .25));
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + x; W.sph([x + Math.sin(a) * .3 * s, y + .8 * s, z + Math.cos(a) * .3 * s], [.14 * s, .1 * s, .14 * s], C.white, MAT(.5, .2)); }
  }
  function build(o) {
    // the log gate: two posts, a log across with a troll's face on it, a lantern on each side
    { const q = beside(6, 0), g = new Grp([q.x, hAt(q.x, q.z), q.z], rY(Math.atan2(-q.d[0], -q.d[1]))), w = P.w + .8;
      for (const sx of [-1, 1]) { const f = g.at([sx * w, 0, 0]); g.cyl([sx * w, hAt(f[0], f[2]) - g.p[1] + 1.9, 0], [.42, 3.9, .42], C.wood, MAT(.4)); g.box([sx * (w - .5), 2.9, .2], [.24, .34, .24], C.warm, MAT(.6, o.golden ? 2.6 : .4), I3, false); if (o.game) lit(g.at([sx * (w - .5), 2.7, .5]), 6); }
      g.cyl([0, 3.75, 0], [.46, w * 2 + 1.2, .46], C.wood2, MAT(.4), rZ(Math.PI / 2)); g.box([0, 4.02, 0], [w * 2 + 1.1, .12, .4], C.white, MAT(.35, 0, 1));
      for (const f of [1, -1]) { const h = g.sub([0, 4.35, .05 * f], f > 0 ? I3 : rY(Math.PI)); h.sph([0, 0, 0], [1.3, 1.05, .5], COL.skin, MAT(.5)); h.sph([0, -.08, .3], [.36, .4, .4], COL.nose, MAT(.6)); for (const sx of [-1, 1]) { h.sph([sx * .3, .14, .22], [.24, .26, .12], C.white, MAT(.8)); h.sph([sx * .28, .12, .28], [.1, .12, .08], C.black, MAT(.9)); h.sph([sx * .72, .1, 0], [.34, .5, .14], COL.skin, MAT(.5)); } for (let i = -2; i <= 2; i++) h.cone([i * .2, .62, 0], [.26, .5, .26], i % 2 ? COL.moss : COL.mossD, MAT(.3), rZ(-i * .22)); } }
    // lanterns down both sides in turn, toadstools between them
    for (let d = 11, k = 0; d < path.len - 2; d += 6.5, k++) {
      if (d > TUNNEL[0] - 1.5 && d < TUNNEL[1] + 1.5) continue;
      const q = beside(d, (k % 2 ? 1 : -1) * (P.w + 1)); lantern(q.x, q.z, o);
      const m = beside(d + 3, (k % 2 ? -1 : 1) * (P.w + 1.3)); if (cellAt(Math.floor(m.x), Math.floor(m.z)).t === 'snow') { toadstool(m.x, m.z, .8); toadstool(m.x + .6, m.z + .35, .5); }
    }
    // the snow tunnel: arches of snow bricks a stride apart, high enough for the camera behind the skier
    for (let d = TUNNEL[0], k = 0; d <= TUNNEL[1]; d += 1.55, k++) {
      const q = beside(d, 0), g = new Grp([q.x, hAt(q.x, q.z) - .15, q.z], rY(Math.atan2(q.d[0], q.d[1]))), n = 13, rx = P.w + 1.05, ry = 3.75;
      for (let i = 0; i < n; i++) { const a = (i + .5) / n * Math.PI, x = Math.cos(a) * rx, y = Math.sin(a) * ry; g.box([x, y, 0], [.62, 1.0, .95], (i + k) % 2 ? C.white : COL_ICE, MAT(.5, .06, 1), rZ(Math.atan2(y / ry / ry, x / rx / rx) + 0)); }
      if (k % 2 === 0) { g.box([0, 3.05, 0], [.26, .3, .26], C.warm, MAT(.6, o.golden ? 2.6 : .5), I3, false); g.box([0, 3.35, 0], [.05, .4, .05], C.dgrey, MAT(.6)); if (o.game) lit(g.at([0, 2.8, 0]), 5.5); }
    }
    // the clearing: a fire pit with log seats
    { const y = hAt(fire[0], fire[1]); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; W.sph([fire[0] + Math.sin(a) * .62, y + .1, fire[1] + Math.cos(a) * .62], [.34, .3, .34], C.grey, MAT(.3)); }
      for (const a of [.4, 1.9, 3.6]) W.cyl([fire[0], y + .12, fire[1]], [.16, .9, .16], C.wood, MAT(.3), m3mul(rY(a), rX(Math.PI / 2 - .2)));
      if (o.game) lit([fire[0], y + 1.1, fire[1]], 8); }
  }
  const COL_ICE = hex('#CFE4F4');

  // ---------- the gnomes ----------
  function spots() {
    const out = [];
    for (let d = 9; d < path.len - 3; d += 1.3) for (const s of [-1, 1]) for (const e of [1.3, 2.2, 3.2]) { const q = beside(d, s * (P.w + e)); out.push([q.x, q.z, Math.atan2(-q.n[0] * s, -q.n[1] * s)]); }
    return out;
  }
  const seat = (i) => { const a = YAW + (i - 2) * .62, x = fire[0] + Math.sin(a) * 1.75, z = fire[1] + Math.cos(a) * 1.75; return { p: [x, hAt(x, z), z], yaw: a + Math.PI }; };
  // hop: up off the snow; wave: an arm up
  function gnome(p, yaw, i, o = {}) {
    const g = new Grp(add(p, [0, o.hop || 0, 0]), rY(yaw)), M = MAT(.5), c = HATS[i % HATS.length];
    if (o.far) { g.box([0, .3, 0], [.38, .5, .3], C.dgrey, M); g.cone([0, .95, 0], [.46, .8, .46], c, M); return; }
    for (const sx of [-1, 1]) g.box([sx * .1, .07, .04], [.15, .14, .24], C.wood, M);
    g.cyl([0, .34, 0], [.44, .46, .4], i % 2 ? COL.furD : hex('#4A5A78'), M); g.cyl([0, .24, 0], [.46, .07, .42], C.black, M);
    g.sph([0, .66, .02], [.38, .34, .36], COL.gskin, M);
    g.sph([0, .5, .14], [.36, .4, .22], COL.beard, MAT(.3)); g.sph([0, .66, .22], [.12, .12, .13], COL.nose, M);
    for (const sx of [-1, 1]) g.sph([sx * .09, .74, .18], [.05, .06, .04], C.black, MAT(.9));
    g.cyl([0, .82, 0], [.46, .1, .46], c, M); g.cone([0, 1.16, -.02], [.4, .66, .4], c, M, rX(-.12 + Math.sin(G.t * 2 + i) * .05)); g.sph([0, 1.5, -.08], [.12, .12, .12], C.white, MAT(.3));
    const w = o.wave ? -2.6 + Math.sin(G.t * 11 + i) * .4 : -.3;
    for (const sx of [-1, 1]) { const R = m3mul(rX(sx > 0 ? w : -.3), rZ(sx * .35)); g.sub([sx * .22, .5, 0], R).box([0, -.14, 0], [.12, .3, .13], i % 2 ? COL.furD : hex('#4A5A78'), M); }
    if (o.lamp) g.sph([.3, .3, .2], [.14, .18, .14], C.warm, MAT(.6, 2.6), I3, false);
  }
  FINDS.add({
    id: 'gnome', n: 5, apart: 9, r: 3.2, stay: 1.6, spots,
    draw(o, far, age) {
      const near = G.sel && G.mode === 'fps' && flat(G.sel.pos, o.p) < 11, hop = age >= 0 ? Math.abs(Math.sin(age * 7)) * .5 : near ? Math.max(0, Math.sin(G.t * 9)) * .12 : 0;
      gnome(o.p, o.yaw, o.i, { far, hop, wave: age >= 0 || near, lamp: G.night });
    },
    reset() { home = []; },
    found(o, n, all) {
      home.push({ i: o.i, at: G.t }); WISHES.note('gnome');
      TOYS.give(2, tr('🧙 A gnome! {n} of {all}', { n, all }), o.p);
      if (n === all) setTimeout(() => { TOYS.give(8, tr('🎉 All the gnomes are home! The troll is happy.'), HOME); emit('yay', HOME); T.mode = 'clap'; T.t = 0; }, 2600);
    },
  });

  // ---------- the troll ----------
  const nose = () => { const f = [Math.sin(YAW), Math.cos(YAW)]; return [HOME[0] + f[0] * 1.2, HOME[1] + 3, HOME[2] + f[1] * 1.2]; };
  function meet() {
    WISHES.note('troll');
    if (!seen) { seen = true; try { localStorage.setItem(KEY, '1'); } catch { /* no storage */ } TOYS.give(5, tr('🧌 You found the troll!'), HOME); }
    else if (G.t - T.starT > 90) { T.starT = G.t; TOYS.give(1, tr('🤧 Atchoo!'), HOME); }
  }
  // it wakes: up with its head, a long breath in, and the sneeze
  function wake() {
    if (T.mode === 'awake') { T.wave = 3; emit('troll', HOME); meet(); return; }
    if (T.mode !== 'sleep') return;
    T.mode = 'wake'; T.t = 0; emit('sniff', HOME);
  }
  function sneeze() {
    T.mode = 'sneeze'; T.t = 0; T.snow = 0; emit('sneeze', HOME);
    const n = nose(), f = [Math.sin(YAW), 0, Math.cos(YAW)];
    for (let i = 0; i < 3; i++) TOYS.puff(add(n, scl(f, .6 + i * 1.1)), 18, 2.2, 4 + i);
    // the snow comes off every tree round the clearing, and those who saw it laugh
    let k = 0; for (const t of TREES) if (Math.hypot(t[0] - HOME[0], t[1] - HOME[2]) < 10 && k++ < 14) setTimeout(() => TOYS.puff([t[0], hAt(t[0], t[1]) + 2 * t[2], t[1]], 7, .6, 2), 60 * k);
    for (const g of G.guests) if (!g.ctrl && !g.remote && flat(g.pos, HOME) < 14) { feel(g, '😆'); g.waveT = 2; }
    meet();
  }
  let solid = false;
  function update(dt) {
    HOME[1] = hAt(HOME[0], HOME[2]);
    // (skiers bump into it as into a tree, softly)
    if (!solid) { solid = true; for (const [dx, dz] of [[0, 0], [-.9, -.3], [.6, -.8], [.9, .5]]) { const t = [HOME[0] + dx, HOME[2] + dz, 2.4], k = Math.floor(t[0]) + ',' + Math.floor(t[1]); if (!G.TH.has(k)) G.TH.set(k, []); G.TH.get(k).push(t); } }
    if (G.world === 'isle' && !isleIn(HOME[0], HOME[2], 0)) return;
    T.t += dt; T.breath += dt; if (T.wave > 0) T.wave -= dt;
    const me = G.sel && G.mode === 'fps' ? G.sel : null;
    if (T.mode === 'wake' && T.t > 1.7) sneeze();
    else if (T.mode === 'sneeze' && T.t > 2.4) { T.mode = G.night ? 'awake' : 'yawn'; T.t = 0; T.wave = 2.5; }
    else if (T.mode === 'yawn' && T.t > 5) { T.mode = 'sleep'; T.t = 0; }
    else if (T.mode === 'clap' && T.t > 7) { T.mode = G.night ? 'awake' : 'yawn'; T.t = 0; }
    else if (T.mode === 'sleep' && G.night) { T.mode = 'awake'; T.t = 0; }
    else if (T.mode === 'awake' && !G.night) { T.mode = 'yawn'; T.t = 0; }
    T.up = mix(T.up, T.mode === 'sleep' ? 0 : 1, 1 - Math.exp(-dt * (T.mode === 'sleep' ? 1.2 : 3)));
    if (T.mode === 'sleep') T.snow = Math.min(1, T.snow + dt / 40);
    // snoring, for whoever is close enough to hear it
    if ((T.snoreT -= dt) <= 0) {
      T.snoreT = 5.2; T.breath = 0;
      const near = me ? flat(me.pos, HOME) < 24 : G.mode === 'iso' && G.iso.halfH < 16 && flat(G.iso.target, HOME) < 14;
      if (T.mode === 'sleep' && near) emit('snore', HOME);
    }
    if (me && T.mode === 'awake' && T.wave <= 0 && flat(me.pos, HOME) < 12) { T.wave = 3; meet(); }
    // guests who pass: hush by day, a wave after dark
    if ((T.reactT -= dt) <= 0) {
      T.reactT = .5;
      for (const g of G.guests) if (!g.ctrl && !g.remote && !g.hiding && g.state === 'ski' && G.t > (g.trollCd || 0) && flat(g.pos, HOME) < 11) { g.trollCd = G.t + 40; if (T.mode === 'sleep') feel(g, '🤫'); else { feel(g, '🧌'); g.waveT = 2.2; } }
    }
  }
  function nearby(g) {
    if (flat(g.pos, HOME) > 6.5) return null;
    return { type: 'troll', label: tr(T.mode === 'sleep' ? '👃 Tickle the troll' : '👋 Wave to the troll'), run() { g.waveT = 2.5; if (T.mode === 'sleep') wake(); else { T.wave = 3; emit('troll', HOME); meet(); } } };
  }
  function ball(p) { if (Math.hypot(p[0] - HOME[0], p[2] - HOME[2]) > 2 || p[1] > HOME[1] + 4.6) return false; TOYS.puff(p, 10, 1, 1.5); emit('splat', p); wake(); return true; }
  function tap(x, y) {
    const s = project(add(HOME, [0, 1.8, 0])), q = project(add(HOME, [0, 4, 0]));
    if (s[2] > 1 || Math.hypot(s[0] - x, s[1] - y) > Math.max(30, Math.abs(q[1] - s[1]) * 1.2)) return false;
    wake(); return true;
  }
  function hud() {
    if (T.mode !== 'sleep' || G.mode === 'enter' || (G.mode === 'iso' && G.iso.halfH > 34) || (G.sel && G.mode !== 'iso' && flat(G.sel.pos, HOME) > 34)) return;
    const s = project(add(HOME, [.5, 5 + Math.sin(G.t * 1.2) * .25, 0]));
    if (s[2] < 1 && s[0] > 0 && s[1] > 0 && s[0] < innerWidth && s[1] < innerHeight) lab('lab bub', '💤', s);
  }

  function drawTroll() {
    const up = T.up, br = Math.sin(T.breath * 6.283 / 5.2 - 1.2) * (T.mode === 'sleep' ? 1 : .4), M = MAT(.35), S = MAT(.5);
    const inh = T.mode === 'wake' ? smooth(.3, 1.6, T.t) : 0, ach = T.mode === 'sneeze' ? Math.max(0, 1 - T.t * 1.6) : 0;
    const g = new Grp(HOME, m3mul(rY(YAW), rX(-inh * .12 + ach * .22)));
    // the legs straight out in front, big feet up
    for (const sx of [-1, 1]) {
      g.beam([sx * .7, .5, .4], [sx * .95, .42, 1.9], .8, COL.fur, M, 'cyl'); g.box([sx * 1.0, .58, 2.2], [.82, 1.12, .44], COL.skin, S, rX(-.12));
      for (let i = 0; i < 4; i++) g.sph([sx * 1.0 + (i - 1.5) * .21, 1.16, 2.24], [.24, .26, .28], COL.skin, S);
    }
    // body and belly, breathing
    g.sph([0, 1.45, 0], [2.8 + br * .06, 2.7 + br * .1, 2.3 + br * .1], COL.fur, M); g.sph([0, 1.3, .42 + br * .05], [2.05, 2.0, 1.75 + br * .14 + inh * .4], COL.belly, M);
    for (const [x, y, z] of [[-1.1, 2.2, -.3], [1.15, 1.9, -.3], [-.6, 2.55, -.55], [.6, 2.5, -.6], [1.2, 1.1, -.5]]) g.sph([x, y, z], [.7, .5, .7], COL.moss, MAT(.2));
    // the arms: hands on the belly; a wave, or clapping
    const wv = T.wave > 0 && T.mode !== 'clap', cl = T.mode === 'clap' ? Math.abs(Math.sin(T.t * 8)) : 0;
    for (const sx of [-1, 1]) {
      const sh = [sx * 1.15, 2.15, .15]; let el = [sx * 1.55, 1.45, .75], ha = [sx * .5, 1.35 + br * .04, 1.42];
      if (T.mode === 'clap') { el = [sx * 1.5, 1.9, 1.0]; ha = [sx * (.2 + cl * .7), 2.1, 1.8]; }
      else if (wv && sx > 0) { el = [1.9, 2.5, .3]; ha = [2.0 + Math.sin(G.t * 7) * .35, 3.6, .5]; }
      g.beam(sh, el, .62, COL.fur, M, 'cyl'); g.beam(el, ha, .52, COL.fur, M, 'cyl'); g.sph(ha, [.62, .56, .6], COL.skin, S);
    }
    // the head: down on the chest asleep, up awake
    const tilt = mix(.42 + br * .03, 0, up) - inh * .45 + ach * .6, h = g.sub([0, mix(2.65, 2.95, up), mix(.45, .25, up)], m3mul(rX(tilt), rZ(mix(.14, 0, up) + (T.mode === 'awake' ? Math.sin(G.t * .7) * .08 : 0))));
    h.sph([0, .5, 0], [1.9, 1.55, 1.5], COL.skin, S); h.sph([0, .06, .3], [1.45, .75, 1.1], COL.skin, S);
    for (const sx of [-1, 1]) { h.sph([sx * 1.08, .55, -.05], [.55, .85, .22], COL.skin, S, rZ(-sx * .35)); h.sph([sx * 1.1, .55, .04], [.3, .55, .12], COL.nose, S, rZ(-sx * .35)); }
    h.sph([0, .42, .86], [.62, .66, .8], ach > 0 || inh > 0 ? C.red : COL.nose, S);
    const open = smooth(.45, .9, up) * (T.mode === 'wake' || ach ? .35 : 1) * (T.mode === 'yawn' && T.t > 3 ? .3 : 1) * ((G.t % 4.3) < .12 ? 0 : 1);
    for (const sx of [-1, 1]) {
      const e = [sx * .42, .74, .6];
      if (open > .1) { h.sph(e, [.4, .42 * open, .24], C.white, MAT(.9, G.night ? .6 : 0)); h.sph(add(e, [0, 0, .1]), [.17, .2 * open, .12], C.black, MAT(1)); }
      else for (const k of [-1, 0, 1]) h.box(add(e, [k * .13, -.04 + Math.abs(k) * .05, .1]), [.15, .05, .05], COL.hair, S, rZ(k * .4));
      h.sph(add(e, [0, .3 + open * .06, .02]), [.6, .2, .28], COL.mossD, MAT(.2), rZ(-sx * .15));
    }
    // the mouth (round for the sneeze), and one tooth
    if (inh > .2 || ach > 0 || T.mode === 'clap') h.sph([0, -.02, .8], [.5, .34 + inh * .2, .22], C.black, S); else { h.box([0, -.03, .84], [.72, .06, .06], COL.hair, S); for (const sx of [-1, 1]) h.box([sx * .38, .01, .8], [.14, .06, .06], COL.hair, S, rZ(sx * .6)); }
    h.box([.22, .06, .87], [.12, .18, .08], C.white, MAT(.8));
    // mossy hair, and the little pine tree
    for (let i = 0; i < 9; i++) { const a = -2.2 + i / 8 * 4.4; h.sph([Math.sin(a) * .72, 1.0 + Math.cos(i * 2.4) * .06, -Math.cos(a) * .5 - .08], [.62, .6, .58], i % 2 ? COL.moss : COL.mossD, MAT(.2)); }
    const sw = Math.sin(G.t * 1.3) * .05 + ach * .5; const tr1 = h.sub([.1, 1.25, -.1], rZ(sw)); tr1.cyl([0, .15, 0], [.13, .4, .13], C.wood, MAT(.3)); for (let i = 0; i < 3; i++) { tr1.cone([0, .5 + i * .32, 0], [.9 - i * .24, .52, .9 - i * .24], i % 2 ? C.pine2 : C.pine, MAT(.4)); if (T.snow > .3) tr1.cone([0, .6 + i * .32, 0], [.62 - i * .18, .34, .62 - i * .18], C.white, MAT(.3)); }
    if (T.snow > .15) { const k = T.snow; h.sph([-.4, 1.28, -.05], [.95 * k, .32 * k, .85 * k], C.white, MAT(.2)); for (const sx of [-1, 1]) g.sph([sx * .95, 2.58, 0], [1.0 * k, .32 * k, .95 * k], C.white, MAT(.2)); }
    SEASONS.troll(tr1, g);
    // the tail over the snow beside it, with its tuft
    const tw = Math.sin(G.t * 1.6) * .2, low = (x, z, r) => { const q = g.at([x, 0, z]); return [x, hAt(q[0], q[2]) - HOME[1] + r, z]; };
    const t0 = [-.8, .5, -.8], t1 = low(-1.8, -.2 + tw, .16), t2 = low(-2.1, .7 + tw, .3);
    g.beam(t0, t1, .22, COL.fur, M, 'cyl'); g.beam(t1, t2, .18, COL.fur, M, 'cyl'); g.sph(t2, [.42, .4, .5], COL.hair, M);
  }
  function draw(cam) {
    if (G.world === 'isle' && !isleIn(HOME[0], HOME[2], 0)) return;
    const VW = viewOf(cam);
    if (!sphereIn(VW.P, add(HOME, [0, 2, 0]), 6)) return;
    const px = VW.k / Math.max(1, len(sub(HOME, cam.pos)));
    if (px < 1.2) return;
    drawTroll();
    // the fire, when anyone is there to enjoy it, and the gnomes who have come home
    const y = hAt(fire[0], fire[1]);
    if (G.night || home.length) for (let i = 0; i < 3; i++) { const f = .8 + Math.sin(G.t * (9 + i * 3) + i) * .2; W.cone([fire[0] + (i - 1) * .16, y + .45 * f, fire[1] + (i % 2) * .12], [.4 - i * .07, .85 * f, .4 - i * .07], i ? COL.ember : C.yellow, MAT(.6, 3), I3, false); }
    for (const h of home) { if (G.t - h.at < 2) continue; const s = seat(h.i), cl = T.mode === 'clap'; gnome(s.p, s.yaw, h.i, { far: px < 9, hop: cl ? Math.abs(Math.sin(G.t * 7 + h.i)) * .4 : 0, wave: cl || (Math.sin(G.t * .5 + h.i * 2) > .8) }); }
  }
  MAP.addPlace({ id: 'troll', icon: '🧌', name: 'Troll Forest', at: () => [HOME[0] + 2, HOME[2]], half: 11, near: 13 });
  return { build, update, draw, hud, tap, nearby, ball, wake, state: T, get home() { return home; } };
})();
