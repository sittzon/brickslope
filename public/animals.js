// Brickslope animals: life on the mountain that isn't people.
//   reindeer  graze at the edge of the forest and wander along it; look up when a skier comes by
//   foxes     sit by the trees and trot across the runs now and then (more at night); tap one and it dives
//             nose first into the snow after a mouse
//   hares     white on white: rest under the trees, hop about, and bolt when a skier comes close
//   birds     a little flock on a tower of each lift: off they fly when your chair (or a friend's) comes by, or
//             now and then on their own, and land on another tower (asleep at night)
//   owl       only at night, on top of a tree by the village, with glowing eyes
// Guests who pass an animal wave at it, with the animal over their heads. Finding each kind (a tap, or riding past
// one) gives stars, once; the kinds found are kept on the device. Each device has its own animals, like its own
// background guests.
// Classic script, loaded after toys.js: it uses the game's globals (G, W, Grp, hAt, TREES, TOYS, ...).
// game.js calls ANIMALS.update(dt), ANIMALS.draw(cam), ANIMALS.tap(x, y) and ANIMALS.player(g).
'use strict';
const ANIMALS = (() => {
  const rnd = mulberry32(4242), rr = (a, b) => a + (b - a) * rnd();
  const FOUND_KEY = 'brickslope.animals';
  const KINDS = {
    reindeer: { e: '🦌', found: '🦌 You found a reindeer!', stars: 3 },
    fox: { e: '🦊', found: '🦊 You found a fox!', stars: 3 },
    hare: { e: '🐇', found: '🐇 You found a snow hare!', stars: 4 },
    bird: { e: '🐦', found: '🐦 You found the little birds!', stars: 2 },
    owl: { e: '🦉', found: '🦉 You found the night owl!', stars: 5 },
  };
  const COL = {
    fox: hex('#E8661C'), foxD: hex('#B9480F'), cream: hex('#F6EBDD'), black: hex('#1B1F24'),
    hare: hex('#F3F6FA'), hareS: hex('#DCE3EC'), pink: hex('#F4A7B9'),
    deer: hex('#7A6553'), deerD: hex('#5C4A3B'), deerW: hex('#E9E2D6'), antler: hex('#A8875A'),
    tit: hex('#F5C518'), titB: hex('#1F5FBF'), titW: hex('#F4F4F4'),
    owl: hex('#8B6A4A'), owlF: hex('#D8C1A0'), eye: hex('#FFD34D'),
  };
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const fwd = (y) => [Math.sin(y), 0, Math.cos(y)];
  const A = [], flocks = [];
  let found = new Set(), spots = [], ready = false, reactT = 0, owl = null, world = null;
  try { found = new Set(JSON.parse(localStorage.getItem(FOUND_KEY) || '[]')); } catch { /* no storage */ }

  // where an animal may be: on this world's snow (the island's edge is a drop)
  const ok = (x, z) => inFine(Math.floor(x), Math.floor(z)) && (G.world !== 'isle' || isleIn(x, z, 3));
  const at = (x, z) => [x, hAt(x, z), z];
  // beside a tree at the edge of the forest, a few metres from a run
  function edgeSpots() {
    const out = [];
    for (const [x, z, s] of TREES) {
      if (!ok(x, z)) continue;
      const pd = pisteDist(x, z).d;
      if (pd < 1.2 || pd > 7) continue;
      // out of the trees, on the open snow on the run's side of this one (in view from above)
      let best = null, bd = 1e9;
      for (let k = 0; k < 8; k++) { const a = k / 8 * 6.28, px = x + Math.cos(a) * 2.2 * s, pz = z + Math.sin(a) * 2.2 * s, d = pisteDist(px, pz).d; if (d > 0.6 && d < bd && ok(px, pz) && !treeHit(px, pz)) { bd = d; best = [px, pz]; } }
      if (best) out.push(best);
    }
    return out;
  }
  const pickSpot = () => spots[Math.floor(rnd() * spots.length)];
  // a spot some way off (dmin..dmax metres), or any
  function spotNear(p, dmin, dmax) {
    for (let i = 0; i < 40; i++) { const s = pickSpot(), d = Math.hypot(s[0] - p[0], s[1] - p[2]); if (d > dmin && d < dmax) return s; }
    return pickSpot();
  }

  function init() {
    world = G.world; spots = edgeSpots(); A.length = 0; flocks.length = 0; owl = null;
    if (spots.length < 10) { ready = true; return; }
    const add1 = (kind, n) => { for (let i = 0; i < n; i++) { const s = pickSpot(); A.push({ kind, p: at(s[0], s[1]), yaw: rnd() * 6.28, mode: 'rest', t: rr(1, 8), ph: rnd() * 6, look: 0, jump: 0 }); } };
    add1('reindeer', 3); add1('fox', 2); add1('hare', 4);
    // a flock on each chairlift's and gondola's cable
    for (const lf of G.lifts) {
      if (lf.T.kind === 'tbar') continue;
      if (G.world === 'isle' && !isleIn(lf.L.A[0], lf.L.A[2], 0)) continue;
      if (lf.L.pts.length < 3) continue;
      const birds = [];
      for (let i = 0; i < 5; i++) birds.push({ p: [0, 0, 0], yaw: lf.yawL, flap: rnd() * 6, hop: 0 });
      const f = { lf, tower: 1, birds, mode: 'sit', t: rr(15, 40), c: null };
      settleFlock(f); flocks.push(f);
    }
    // the owl: the tree nearest the lodge with room round it
    let best = null, bd = 1e9;
    for (const t of TREES) { const d = Math.hypot(t[0] - 50, t[1] - 47); if (t[2] > 0.9 && d < bd && ok(t[0], t[1])) { bd = d; best = t; } }
    if (best) owl = { kind: 'owl', p: [best[0], hAt(best[0], best[1]) - 0.05 + 2.12 * best[2], best[1]], yaw: Math.PI * 0.25, head: 0, t: 0, flap: 0 };
    ready = true;
  }

  // ---------- each kind ----------
  function nearSkier(p, r) {
    let best = null, bd = r;
    for (const g of G.guests) { if (g.state !== 'ski' && g.state !== 'player') continue; const d = flat(g.pos, p); if (d < bd) { bd = d; best = g; } }
    return best;
  }
  function walk(a, to, speed, dt) {
    const d = [to[0] - a.p[0], to[2] - a.p[2]], l = Math.hypot(d[0], d[1]);
    if (l < 0.15) return true;
    const s = Math.min(l, speed * dt);
    a.p = at(a.p[0] + d[0] / l * s, a.p[2] + d[1] / l * s);
    a.yaw = angLerp(a.yaw, Math.atan2(d[0], d[1]), Math.min(1, dt * 6));
    a.ph += dt * speed * 4.5;
    return false;
  }
  function reindeer(a, dt) {
    const sk = nearSkier(a.p, 7);
    a.look = mix(a.look, sk || a.mode === 'bellow' ? 1 : 0, Math.min(1, dt * 3));   // head up to watch
    if (a.mode === 'bellow') { if ((a.t -= dt) <= 0) { a.mode = 'rest'; a.t = rr(4, 10); } return; }
    if (a.mode === 'rest') { if (sk) a.yaw = angLerp(a.yaw, Math.atan2(sk.pos[0] - a.p[0], sk.pos[2] - a.p[2]), Math.min(1, dt * 2)); if ((a.t -= dt) <= 0) { a.mode = 'walk'; a.to = spotNear(a.p, 4, 22); } return; }
    const to = at(a.to[0], a.to[1]);
    if (walk(a, to, 0.9, dt)) { a.mode = 'rest'; a.t = rr(8, 20); }
  }
  function fox(a, dt) {
    if (a.mode === 'pounce') {
      a.t += dt; const u = Math.min(1, a.t / 0.7);
      a.jump = 1.4 * u * (1 - u) * 4 * 0.35; a.p = at(a.from[0] + a.dir[0] * 1.6 * u, a.from[2] + a.dir[2] * 1.6 * u); a.p[1] += a.jump;
      a.dive = u;
      if (u >= 1) { TOYS.puff && TOYS.puff(a.p, 16, 2.2, 2); a.mode = 'stuck'; a.t = 1.6; a.jump = 0; }
      return;
    }
    if (a.mode === 'stuck') { if ((a.t -= dt) <= 0) { a.mode = 'rest'; a.dive = 0; a.t = rr(2, 5); } return; }
    if (a.mode === 'rest') { if ((a.t -= dt * (G.night ? 2.5 : 1)) <= 0) { a.mode = 'trot'; a.to = spotNear(a.p, 10, 32); } return; }
    if (walk(a, at(a.to[0], a.to[1]), 2.6, dt)) { a.mode = 'rest'; a.t = rr(6, 16); }
  }
  function hare(a, dt) {
    // hops: the next one starts as the last lands
    if (a.mode === 'hop' || a.mode === 'flee') {
      a.h += dt / (a.mode === 'flee' ? 0.32 : 0.45);
      const u = a.h % 1; a.jump = (a.mode === 'flee' ? 0.55 : 0.35) * 4 * u * (1 - u);
      const sp = a.mode === 'flee' ? 5 : 1.6, arrived = walk(a, at(a.to[0], a.to[1]), sp, dt);
      a.p[1] += a.jump;
      if (arrived) { a.mode = 'rest'; a.jump = 0; a.t = rr(3, 12); }
      return;
    }
    const sk = nearSkier(a.p, 4.5);
    if (sk) { scare(a, sk.pos); return; }
    if ((a.t -= dt * (G.night ? 2 : 1)) <= 0) { a.mode = 'hop'; a.h = 0; a.to = spotNear(a.p, 3, 14); }
  }
  // off, away from p, zigzagging
  function scare(a, p) {
    const d = norm([a.p[0] - p[0], 0, a.p[2] - p[2]]), s = rnd() < .5 ? 1 : -1;
    const tx = a.p[0] + d[0] * 9 + d[2] * s * 3, tz = a.p[2] + d[2] * 9 - d[0] * s * 3;
    a.to = ok(tx, tz) ? [tx, tz] : spotNear(a.p, 4, 14); a.mode = 'flee'; a.h = 0;
  }
  // the flock: on a tower's crossbeam (the chairs pass under it) until someone playing rides by, or it is time to
  // move on; then up and round, and down onto another tower
  const towerTop = (f) => add(f.lf.L.pts[f.tower], [0, 0.13, 0]);
  const perch = (f, i) => add(towerTop(f), scl(f.lf.L.perp, (i - 2) * 0.3));
  function flock(f, dt) {
    if (G.night) { f.mode = 'sleep'; return; }
    if (f.mode === 'sleep') { f.mode = 'sit'; settleFlock(f); }
    if (f.mode === 'sit') {
      f.birds.forEach((b, i) => { b.p = perch(f, i); b.yaw = f.lf.yawL + (i % 2 ? .4 : -.3); if ((b.hop -= dt) < -rr(2, 6)) b.hop = 0.25; });
      const top = towerTop(f);
      const ridden = f.lf.chairs.some((c) => (c.friends && c.friends.size || (G.sel && G.sel.ctrl && c.riders.includes(G.sel))) && len(sub(chairPos(c).p, top)) < 4);
      if (ridden || (f.t -= dt) <= 0) takeOff(f);
      return;
    }
    // flying: round above where they were, then down onto the new tower
    f.t -= dt;
    f.birds.forEach((b, i) => {
      const a = G.t * 2.2 + i * 1.25, to = f.t > 0 ? add(f.c, [Math.cos(a) * 3.2, 3 + Math.sin(G.t * 3 + i) * .6, Math.sin(a) * 3.2]) : perch(f, i);
      const d = sub(to, b.p);
      b.p = add(b.p, scl(d, Math.min(1, dt * (f.t > 0 ? 2.2 : 2.6))));
      if (len(d) > 0.05) b.yaw = Math.atan2(d[0], d[2]);
      b.flap += dt * 22;
    });
    if (f.t <= -2.2) { f.mode = 'sit'; f.t = rr(20, 45); }
  }
  function takeOff(f) {
    f.mode = 'fly'; f.t = rr(2.5, 4); f.c = towerTop(f);
    if (flat(f.c, G.iso.target) < 40 || (G.sel && flat(f.c, G.sel.pos) < 25)) emit('chirp', f.c);
    settleFlock(f);
  }
  // a tower to land on, not the one they left
  function settleFlock(f) {
    const n = f.lf.L.pts.length - 2;
    if (n < 1) return;
    let t = 1 + Math.floor(rnd() * n);
    if (t === f.tower && n > 1) t = 1 + (t % n);
    f.tower = t;
  }

  // ---------- update ----------
  function update(dt) {
    if (!ready || world !== G.world) init();   // (the first frame, or the other world chosen)
    for (const a of A) {
      if (a.kind === 'reindeer') reindeer(a, dt); else if (a.kind === 'fox') fox(a, dt); else hare(a, dt);
      if (!ok(a.p[0], a.p[2])) { const s = pickSpot(); a.p = at(s[0], s[1]); a.mode = 'rest'; a.t = rr(2, 6); a.jump = 0; }
    }
    for (const f of flocks) flock(f, dt);
    if (owl) { owl.t += dt; owl.head = Math.sin(owl.t * 0.4) * 1.1 + Math.sin(owl.t * 1.7) * 0.2; if (owl.flap > 0) owl.flap -= dt; }
    // guests who pass an animal wave at it
    if ((reactT -= dt) <= 0) {
      reactT = 0.3;
      const seen = A.filter((a) => a.mode !== 'stuck').concat(flocks.filter((f) => f.mode === 'fly').map((f) => ({ kind: 'bird', p: f.c })));
      if (G.night && owl) seen.push(owl);
      for (const g of G.guests) {
        if (g.ctrl || g.remote || g.hiding || G.t < (g.animalCd || 0)) continue;
        if (!['ski', 'queue', 'toQueue', 'toPiste', 'toLodge', 'lift'].includes(g.state)) continue;
        for (const a of seen) if (flat(g.pos, a.p) < (a.kind === 'reindeer' ? 9 : 6)) { g.waveT = 2.2; g.animalCd = G.t + 30; feel(g, KINDS[a.kind].e); break; }
      }
    }
  }

  // ---------- finding them ----------
  function find(kind, p) {
    if (found.has(kind)) return;
    found.add(kind);
    try { localStorage.setItem(FOUND_KEY, JSON.stringify([...found])); } catch { /* no storage */ }
    const n = found.size, all = Object.keys(KINDS).length;
    WISHES.note('animal'); TOYS.give(KINDS[kind].stars, `${tr(KINDS[kind].found)} (${n}/${all})`, p);
    if (n === all) setTimeout(() => TOYS.give(10, tr('🏆 You found every animal!'), p), 3200);
  }
  // a tap on the overview: the nearest animal under the finger does its thing
  function tap(x, y) {
    let best = null, bd = 44;
    const cand = A.map((a) => ({ a, p: a.p, kind: a.kind }));
    for (const f of flocks) if (f.mode !== 'sleep') for (const b of f.birds) cand.push({ f, p: b.p, kind: 'bird' });
    if (owl && G.night) cand.push({ a: owl, p: owl.p, kind: 'owl' });
    for (const c of cand) { const s = project(add(c.p, [0, 0.5, 0])); const d = Math.hypot(s[0] - x, s[1] - y); if (s[2] < 1 && d < bd) { bd = d; best = c; } }
    if (!best) return false;
    const a = best.a;
    if (best.kind === 'fox' && a.mode !== 'pounce' && a.mode !== 'stuck') { a.mode = 'pounce'; a.t = 0; a.from = [...a.p]; a.dir = fwd(a.yaw); emit('boing', a.p); }
    else if (best.kind === 'hare') { scare(a, add(a.p, scl(fwd(rnd() * 6.28), 2))); emit('boing', a.p); }
    else if (best.kind === 'reindeer') { a.mode = 'bellow'; a.t = 1.8; emit('grunt', a.p); }
    else if (best.kind === 'bird') { if (best.f.mode === 'sit') takeOff(best.f); else emit('chirp', best.p); }
    else if (best.kind === 'owl') { a.flap = 1.2; emit('night', a.p); }
    find(best.kind, best.p);
    return true;
  }
  // riding: an animal close by counts as found
  function player(g) {
    for (const a of A) if (flat(g.pos, a.p) < 7) find(a.kind, a.p);
    for (const f of flocks) if (f.mode !== 'sleep' && len(sub(g.pos, f.birds[2].p)) < 8) find('bird', f.birds[2].p);
    if (owl && G.night && flat(g.pos, owl.p) < 10) find('owl', owl.p);
  }

  // ---------- drawing ----------
  function legs(g, xs, zs, top, h, ph, swing, col, t = 0.07) {
    let i = 0;   // (diagonal pairs swing together)
    for (const z of zs) for (const x of xs) { const a = Math.sin(ph + (i++ % 3 ? Math.PI : 0)) * swing; g.sub([x, top, z], rX(a)).box([0, -h / 2, 0], [t, h, t], col, MAT(.5)); }
  }
  function drawFox(a, far) {
    const g = new Grp(a.p, m3mul(rY(a.yaw), rX((a.dive || 0) * 1.1))), M = MAT(.55), moving = a.mode === 'trot';
    if (far) { g.box([0, .4, 0], [.3, .3, .75], COL.fox, M); return; }
    const sit = a.mode === 'rest';
    if (sit) {
      g.box([0, .38, -.05], [.28, .42, .4], COL.fox, M, rX(-.45)); g.box([0, .42, .12], [.2, .3, .12], COL.cream, M);
      for (const x of [-.08, .08]) g.box([x, .14, .18], [.07, .28, .07], COL.black, M);
      g.beam([0, .12, -.2], [.32, .1, .1], .14, COL.fox, M, 'cyl'); g.sph([.36, .1, .14], [.14, .14, .14], COL.cream, M);
    } else {
      legs(g, [-.1, .1], [.24, -.24], .32, .32, a.ph, moving ? .6 : 0, COL.black);
      g.box([0, .44, 0], [.28, .26, .72], COL.fox, M); g.box([0, .38, .3], [.2, .16, .18], COL.cream, M);
      const wag = Math.sin(G.t * 6) * .25;
      g.beam([0, .46, -.34], [wag, .36, -.86], .15, COL.fox, M, 'cyl'); g.sph([wag * 1.2, .34, -.92], [.15, .15, .15], COL.cream, M);
    }
    const hy = sit ? .7 : .6, hz = sit ? .2 : .47;
    g.box([0, hy, hz], [.24, .22, .26], COL.fox, M); g.box([0, hy - .05, hz + .19], [.12, .1, .16], COL.cream, M); g.box([0, hy - .02, hz + .28], [.05, .05, .04], COL.black, MAT(.9));
    for (const x of [-.08, .08]) { g.cone([x, hy + .17, hz - .02], [.1, .15, .07], COL.foxD, M); g.box([x * .8, hy + .04, hz + .13], [.035, .035, .02], COL.black, MAT(.9)); }
  }
  function drawHare(a, far) {
    const g = new Grp(a.p, rY(a.yaw)), M = MAT(.4), c = COL.hare;
    if (far) { g.sph([0, .22, 0], [.34, .3, .44], c, M); return; }
    const up = a.jump > 0.05;
    g.sph([0, .22, 0], [.34, .3, up ? .5 : .42], c, M); g.sph([0, .2, -.22], [.12, .12, .12], COL.titW, M);
    g.sph([0, .36, .2], [.2, .2, .22], c, M);
    for (const x of [-.05, .05]) { g.box([x, .55, .14], [.05, .26, .08], c, M, rX(up ? -.5 : -.15)); g.box([x, .66, .08], [.052, .06, .082], COL.black, M, rX(up ? -.5 : -.15)); g.box([x * 1.6, .39, .29], [.03, .035, .02], COL.black, MAT(.9)); }
    g.box([0, .33, .31], [.04, .03, .02], COL.pink, M);
    g.box([0, .05, .12], [.16, .1, .1], COL.hareS, M); g.box([0, .05, -.16], [.2, .1, .24], COL.hareS, M);
  }
  function drawDeer(a, far) {
    const g = new Grp(a.p, rY(a.yaw)), M = MAT(.5);
    if (far) { g.box([0, 1.0, 0], [.5, .55, 1.2], COL.deer, M); g.box([0, .4, 0], [.4, .8, 1], COL.deerD, M); return; }
    legs(g, [-.17, .17], [.45, -.45], .8, .8, a.ph, a.mode === 'walk' ? .4 : 0, COL.deerD, .1);
    g.box([0, 1.05, 0], [.52, .55, 1.25], COL.deer, M); g.box([0, .82, 0], [.44, .12, 1.0], COL.deerW, M); g.box([0, 1.15, -.64], [.16, .14, .06], COL.deerW, M);
    // the neck down to the snow while grazing, up when looking
    const k = a.look, chew = a.mode === 'rest' && k < .5 ? Math.sin(G.t * 5) * .04 : 0;
    const nb = [0, 1.2, .55], head = [0, mix(.45, 1.7, k) + chew, mix(1.05, .95, k)];
    g.beam(nb, head, .26, COL.deerW, M);
    const hg = g.sub(head, rX(mix(.9, -.1, k) + (a.mode === 'bellow' ? -.5 + Math.sin(G.t * 9) * .1 : 0)));
    hg.box([0, 0, .18], [.24, .24, .44], COL.deer, M); hg.box([0, -.03, .42], [.16, .15, .1], COL.deerD, M);
    for (const s of [-1, 1]) {
      hg.box([s * .11, .07, .25], [.03, .04, .03], COL.black, MAT(.9)); hg.box([s * .17, .1, .06], [.1, .06, .14], COL.deer, M);
      // antlers: a beam up and out, two tines forward
      const b0 = [s * .08, .12, .02], b1 = [s * .35, .55, -.12], b2 = [s * .45, .85, .02];
      hg.beam(b0, b1, .05, COL.antler, MAT(.7), 'cyl'); hg.beam(b1, b2, .045, COL.antler, MAT(.7), 'cyl');
      hg.beam(b1, [s * .3, .7, .2], .04, COL.antler, MAT(.7), 'cyl'); hg.beam([s * .2, .33, -.05], [s * .22, .4, .2], .035, COL.antler, MAT(.7), 'cyl');
    }
  }
  function drawBird(b, flying) {
    const g = new Grp(b.p, rY(b.yaw)), M = MAT(.6), hop = b.hop > 0 ? Math.sin(b.hop * 12.5) * .06 : 0;
    g.sph([0, .1 + hop, 0], [.2, .2, .26], COL.tit, M); g.sph([0, .22 + hop, .1], [.15, .15, .15], COL.titB, M);
    g.box([0, .21 + hop, .17], [.1, .06, .04], COL.titW, M); g.box([0, .2 + hop, .2], [.03, .03, .06], COL.black, M);
    g.box([0, .08 + hop, -.18], [.06, .03, .16], COL.titB, M);
    const w = flying ? Math.sin(b.flap) * .9 : 0;
    for (const s of [-1, 1]) g.sub([s * .09, .13 + hop, 0], rZ(s * w)).box([s * .1, 0, -.02], [.2, .025, .14], COL.titB, M);
  }
  function drawOwl(o) {
    const g = new Grp(o.p, rY(o.yaw)), M = MAT(.5);
    g.box([0, .28, 0], [.34, .46, .3], COL.owl, M); g.box([0, .22, .12], [.22, .3, .08], COL.owlF, M);
    const w = o.flap > 0 ? Math.sin(G.t * 20) * .8 : 0;
    for (const s of [-1, 1]) g.sub([s * .18, .4, 0], rZ(s * (.1 + w))).box([0, -.15, 0], [.06, .32, .24], COL.owl, M);
    const h = g.sub([0, .58, 0], rY(o.head));
    h.box([0, 0, 0], [.32, .24, .26], COL.owl, M); h.box([0, 0, .1], [.26, .18, .08], COL.owlF, M);
    for (const s of [-1, 1]) { h.sph([s * .07, .02, .15], [.08, .08, .04], COL.eye, MAT(.6, 2.6), I3, false); h.cone([s * .12, .17, 0], [.06, .1, .06], COL.owl, M); }
    h.box([0, -.05, .16], [.04, .06, .04], COL.black, M);
  }
  function draw(cam) {
    if (!ready) return;
    const VW = viewOf(cam), k = VW.k;
    const vis = (p, r) => sphereIn(VW.P, p, r);
    const farOf = (p) => k / Math.max(1, len(sub(p, cam.pos))) < 9;
    for (const a of A) {
      if (!vis(add(a.p, [0, .6, 0]), 1.6)) continue;
      const far = farOf(a.p);
      if (a.kind === 'fox') drawFox(a, far); else if (a.kind === 'hare') drawHare(a, far); else drawDeer(a, far);
    }
    for (const f of flocks) {
      if (f.mode === 'sleep' || !vis(f.birds[2].p, 6)) continue;
      if (k / Math.max(1, len(sub(f.birds[2].p, cam.pos))) < 4) continue;   // (too small to see)
      for (const b of f.birds) drawBird(b, f.mode === 'fly');
    }
    if (owl && G.night && vis(owl.p, 1)) drawOwl(owl);
  }

  return { update, draw, tap, player, get found() { return found; }, get all() { return { walkers: A, flocks, owl }; } };
})();
