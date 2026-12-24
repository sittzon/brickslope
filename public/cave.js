// Brickslope crystal cave: a surprise inside North Peak. Where the railway's tunnel is deepest the bore opens into a
// great chamber full of glowing crystals, with an underground lake, sleepy bats and a little miner. It is seen only from
// the train (or its driver's seat), which slows down there; the crystals round the tunnel mouths are the hint. The first
// ride through gives stars, and it can be one of the day's wishes.
//   game.js has the place (CAVE, metres along the track), leaves out the tunnel's lining there and slows the trains
//   (RAIL). Each device sees its own miner and bats.
// Classic script, loaded after toys.js. game.js builds the still parts with CRYSTALS.build(o), and calls
// CRYSTALS.update(dt) and CRYSTALS.draw(cam).
'use strict';
const CRYSTALS = (() => {
  const KEY = 'brickslope.cave';
  const [D0, D1] = CAVE, MID = (D0 + D1) / 2, HALF = (D1 - D0) / 2;
  const ROCK = ['#2C315C', '#252A50', '#343B6E', '#2A3A66'].map(hex), FLOOR = hex('#222743'), LAKE = hex('#1290C4');
  const GLOW = ['#12B4FF', '#FF2FA8', '#7A45FF', '#1FDB84', '#FFA51F'].map(hex);
  let seen = false; try { seen = localStorage.getItem(KEY) === '1'; } catch { /* no storage */ }
  let chimeT = 0, inside = false;
  // how wide (to each side) and how high the chamber is at d
  const round = (d) => Math.sqrt(Math.max(0, 1 - ((d - MID) / HALF) ** 2));
  const wide = (d) => 1.5 + 4.9 * round(d), high = (d) => 3.1 + 3.5 * round(d);
  // a frame on the rails at d: x across (away from the middle of the island is +), y up, z the way the trains go (tilt:
  // uphill with the rails)
  const frameAt = (d, tilt) => { const a = trackAt(d), R = rY(Math.atan2(a.d[0], a.d[1])); return new Grp([a.p[0], thAt(d), a.p[1]], tilt ? m3mul(R, rX(-Math.atan(thAt(d + .5) - thAt(d - .5)))) : R); };

  function crystal(g, p, h, w, R, c, e = .6) { const q = g.sub(p, R); q.box([0, h * .32, 0], [w, h * .64, w], c, MAT(.6, e), rY(.78)); q.cone([0, h * .82, 0], [w * 1.42, h * .4, w * 1.42], c, MAT(.6, e * 1.35), rY(.78)); }
  function cluster(g, p, s, R, r) {
    const c = GLOW[Math.floor(r() * GLOW.length)];
    crystal(g, p, 1.7 * s, .34 * s, R, c);
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + r(), t = .35 + r() * .35; crystal(g, add(p, m3v(R, [Math.sin(a) * .26 * s, 0, Math.cos(a) * .26 * s])), (.7 + r() * .6) * s, .22 * s, m3mul(R, m3mul(rY(a), rX(t))), r() < .75 ? c : GLOW[Math.floor(r() * GLOW.length)], (.5 + r() * .3)); }
  }
  function build(o) {
    const r = mulberry32(909);
    // the shell: a ring of rock blocks a metre at a time, thick enough to close the steps between two rings
    for (let d = D0 + .5; d < D1; d += 1) {
      const g = frameAt(d, true), w = wide(d), h = high(d), n = 15;
      for (let i = 0; i < n; i++) {
        const a = (i + .5) / n * Math.PI, x = Math.cos(a), y = Math.sin(a), th = 1.7 + r() * .3, sz = Math.PI * Math.max(w, h) / n * 1.25, k = r() * .35;
        g.box([x * (w + th / 2 - k), y * (h + th / 2 - k) - .2, 0], [th, sz, 1.12], ROCK[Math.floor(r() * 4)], MAT(.45), rZ(Math.atan2(y * w, x * h)));
      }
      g.box([0, -.3, 0], [2 * w + 1.4, .4, 1.1], FLOOR, MAT(.5));
    }
    // (over the bore at each end, where the chamber is higher than the tunnel)
    for (const d of [D0 - .1, D1 + .1]) { const g = frameAt(d); g.box([0, TUN_H + TUN_ROOF + 1.2, 0], [7, 2.6, .8], ROCK[1], MAT(.4)); for (const sx of [-1, 1]) g.box([sx * 3.2, 1.8, 0], [1.6, 4.4, .8], ROCK[0], MAT(.4)); }
    // the lake, with stepping stones, on the outer side
    { const g = frameAt(MID, true); g.cyl([3.5, -.09, 0], [3.7, .1, 14.6], hex('#3A4180'), MAT(.4)); g.cyl([3.5, -.05, 0], [3.2, .1, 14], LAKE, MAT(1, .3, 3)); }
    for (let i = 0; i < 5; i++) { const g = frameAt(MID - 4 + i * 2); g.cyl([2.6 + (i % 2) * .9, 0, 0], [.7, .24, .7], ROCK[2], MAT(.5)); }
    // crystals: on the floor along the walls, out of the walls, and hanging from the roof
    for (let d = D0 + 1.6; d < D1 - 1.2; d += 1.7) for (const s of [-1, 1]) {
      const g = frameAt(d + r() * .6), w = wide(d), h = high(d);
      cluster(g, [s * Math.max(1.55, w - .5 - r() * .7), -.1, 0], .55 + .75 * round(d) * (.7 + r() * .5), rZ(s * (.12 + r() * .25)), r);
      if (round(d) > .45 && r() < .8) { const a = .55 + r() * .45; cluster(g, [s * Math.cos(a) * (w + .1), Math.sin(a) * h, 0], .5 + r() * .5, rZ(s * (Math.PI / 2 + a * .8)), r); }
      if (round(d) > .6 && r() < .7) cluster(g, [s * r() * w * .45, h + .15, 0], .5 + r() * .6, rX(Math.PI), r);
    }
    for (const d of [D0 + 4, MID, D1 - 4]) if (o.game) lit(frameAt(d).at([0, 3, 0]), 9);
    // the hint: a few crystals in the snow by the tunnel's mouths (the two ends of this one)
    for (const pt of TRACK.portals) {
      if (Math.min(Math.abs(pt.d - D0), Math.abs(pt.d - D1)) > 14) continue;
      const g = frameAt(pt.d + (pt.into > 0 ? -1.4 : 1.4));
      for (const s of [-1, 1]) { const q = g.at([s * 2.9, 0, 0]); cluster(new Grp([q[0], hAt(q[0], q[2]) - .1, q[2]], g.R), [0, 0, 0], .8, rZ(-s * .2), r); }
    }
  }

  // ---------- the miner and the bats ----------
  const MINE = MID + 3.2, side = -1;
  function drawMiner(k) {
    const g = frameAt(MINE), w = wide(MINE), p = g.at([side * (w - 2.3), 0, 0]), rock = g.at([side * (w - 1.2), 0, 0]);
    const toRail = Math.atan2(g.p[0] - p[0], g.p[2] - p[2]), yaw = angLerp(Math.atan2(rock[0] - p[0], rock[2] - p[2]), toRail, k), hit = (G.t * 1.1) % 1, sw = hit < .7 ? -2.5 * ease(hit / .7) : -2.5 + 1.9 * ((hit - .7) / .3);
    const f = figure(p, yaw, { scale: .74, jacket: C.orange, pants: hex('#3E4C63'), skin: SKIN[0], head: 'helmet', helmet: C.yellow, goggle: C.dgrey, arms: k > .5 ? [[-.4, .15], [-2.7 + Math.sin(G.t * 9) * .35, .35]] : [[sw, .1], [sw, .1]] });
    const u = f.u; u.sph([0, .72, .2], [.18, .16, .1], C.warm, MAT(.8, 3), I3, false); u.sph([0, .5, .13], [.24, .2, .14], C.white, MAT(.3));
    if (k < .5) { const a = f.hands[0], b = f.hands[1], m = scl(add(a, b), .5), dir = [Math.sin(yaw), 0, Math.cos(yaw)], tip = add(m, add(scl(dir, .45), [0, .2, 0])); wbeam(m, tip, .06, C.wood, MAT(.5), 'cyl'); W.box(tip, [.5, .09, .09], C.metal, MAT(.95), rY(yaw + Math.PI / 2));
      if (hit > .92) for (let i = 0; i < 5; i++) { const s = .05 + Math.random() * .06; W.box(add(rock, [(Math.random() - .5) * .6, .7 + Math.random() * .6, (Math.random() - .5) * .6]), [s, s, s], C.yellow, MAT(.9, 3), I3, false); } }
    crystal(new Grp(rock), [0, 0, 0], 1.5, .4, rZ(.15), GLOW[4], .8);
    // the trolley of crystals beside
    const t = frameAt(MINE - 1.7).sub([side * (w - 2.2), 0, 0], I3); t.box([0, .5, 0], [.7, .45, 1], C.wood, MAT(.4)); for (const z of [-.3, .3]) t.cyl([0, .18, z], [.3, .8, .3], C.dgrey, MAT(.7), rZ(Math.PI / 2)); for (let i = 0; i < 4; i++) crystal(t, [-.2 + (i % 2) * .35, .62, -.3 + i * .2], .5, .16, rX((i - 1.5) * .2), GLOW[i], .6);
  }
  function drawBat(i, k) {
    const g0 = frameAt(MID - 6 + i * 4.5), h = high(MID), hang = g0.at([(i % 2 ? 1 : -1) * 1.6, h - .7, 0]);
    const a = G.t * 1.7 + i * 2.1, fly = frameAt(MID + Math.sin(a * .6) * 6).at([Math.cos(a) * 2.6, 3.5 + Math.sin(a * 1.3) * .6, 0]), p = vmix(hang, fly, k), M = MAT(.5), c = hex('#5B4B8A');
    const g = new Grp(p, m3mul(rY(a), rX(Math.PI * (1 - k)))), fl = k > .1 ? Math.sin(G.t * 16 + i) * .7 : 1.25;
    g.sph([0, 0, 0], [.3, .3, .3], c, M); for (const s of [-1, 1]) { g.cone([s * .09, .2, 0], [.1, .16, .08], c, M); g.sph([s * .07, .03, .13], [.06, .07, .04], C.yellow, MAT(.9, k > .1 ? 2 : 0), I3, false); g.sub([s * .12, .02, 0], rZ(s * fl)).box([s * .24, 0, 0], [.48, .03, .24], hex('#7B68B0'), M); }
  }

  // ---------- being there ----------
  // where along the track whoever plays is, on a train or driving one (or -1)
  function rideD() {
    if (G.mode === 'drive') { const t = TRAINS.find((o) => o.drive); return t ? t.drive.S.s : -1; }
    const g = G.mode === 'fps' ? G.sel : null;
    if (!g || g.state !== 'train' || g.train == null) return -1;
    const t = TRAINS[g.train]; return t.S ? modL(t.S.s - 2.5 * seatCar(t.riders.indexOf(g))) : -1;
  }
  let wave = 0;
  function update(dt) {
    const d = rideD(), on = d > D0 - 1 && d < D1 + 1;
    wave = mix(wave, on ? 1 : 0, Math.min(1, dt * 2.5));
    if (on) {
      if ((chimeT -= dt) <= 0) { chimeT = 1.7 + Math.random(); emit('crystal', frameAt(d + 3).at([0, 3, 0])); }
      if (!inside) {
        const p = frameAt(d).p; WISHES.note('cave');
        if (!seen) { seen = true; try { localStorage.setItem(KEY, '1'); } catch { /* no storage */ } TOYS.give(8, tr('💎 You found the crystal cave!'), p); emit('yay', p); } else toast(tr('💎 The crystal cave!'));
        for (const g of G.guests) if (g.state === 'train' && !g.ctrl && !g.remote && Math.hypot(g.pos[0] - p[0], g.pos[2] - p[2]) < 12) feel(g, '🤩');
      }
    }
    inside = on;
  }
  function draw(cam) {
    if (wave < .02) return;   // (nobody else can see in)
    const d = rideD(); drawMiner(d > 0 && Math.abs(d - MINE) < 7 ? 1 : 0);
    for (let i = 0; i < 3; i++) drawBat(i, wave);
    // glints on the crystals, and motes of light in the air
    const r = mulberry32(31);
    for (let i = 0; i < 46; i++) { const g = frameAt(D0 + 1.5 + r() * (D1 - D0 - 3)), a = r() * Math.PI, ph = (G.t * (.25 + r() * .3) + r()) % 1, s = Math.sin(ph * Math.PI) * (.05 + r() * .07), q = .55 + r() * .4; g.box([Math.cos(a) * 5 * q, .4 + Math.sin(a) * 5 * q + Math.sin(G.t * .4 + i) * .2, 0], [s, s, s], GLOW[i % 5], MAT(.6, 1.2), rY(G.t + i), false); }
  }
  // the light while someone is in there: it's dark in a mountain, so the crystals are what shines
  const DARK = { sunCol: [.1, .12, .22], skyTop: lin(hex('#8287D6')), skyHor: lin(hex('#7F74C8')), ground: lin(hex('#7A7FC4')), amb: 1.5, exposure: 1, sat: 1.12, con: 1.05, bloomThr: .75, bloom: .5, glow: .45, glowBase: 1, vig: .5, lampK: .55, fogCol: lin(hex('#23264F')) };
  function look(L) {
    if (wave > .01) for (const k in DARK) { const a = L[k] ?? 0, b = DARK[k]; L[k] = Array.isArray(b) ? (Array.isArray(a) ? a : b).map((v, i) => mix(v, b[i], wave)) : mix(a, b, wave); }
    return L;
  }
  return { build, update, draw, look, rideD, get inside() { return inside; } };
})();
