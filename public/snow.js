// Brickslope snow: the runs change through the day.
//   wear      every run is cut into 4 m cells; skiers wear a cell from fresh corduroy (stripes) into bumps
//   powder    while it snows, fresh snow piles up on every run (faster off piste) and covers stripes and bumps;
//             skiers pack it down again
//   guests    skiers like fresh corduroy (😍); good skiers go looking for powder (🤩); worn runs are slower and
//             tired skiers fall on the bumps
//   snowcats  two, parked by the village by day. In the evening and at night they drive out, each to the run that
//             needs it most, and groom it end to end, leaving fresh corduroy behind; back to their spots by
//             morning. Tap one for its card: send it out to groom a run by day, or drive it yourself (drive.js):
//             every run it drives over comes out fresh.
// Each device has its own snow, like its own background guests.
// Classic script, loaded after toys.js: it uses the game's globals (G, W, Grp, hAt, pathAt, TOYS, ...).
// game.js calls SNOW.update(dt), SNOW.draw(cam), SNOW.tap(x, y), SNOW.lights(...) and the skiing ones below.
'use strict';
const SNOW = (() => {
  const CELL = 4, rnd = mulberry32(909), rr = (a, b) => a + (b - a) * rnd();
  const STRIPE = hex('#A9BDD8'), CAT = { body: hex('#D3262C'), dark: hex('#2A2F36'), track: hex('#1F2329'), blade: hex('#E5E9EE'), beacon: hex('#FF9F1A'), lamp: hex('#FFF3D0') };
  // where each one sleeps: behind the lodge, and past the second lift (clear of the queues), facing the mountain
  const PARK = [[55, 62], [73.8, 46.5]], PARK_YAW = Math.PI;
  const cats = [];
  let ready = false, world = null, meanT = 0, moodT = 0, sprayT = 0;

  // ---------- the snow on each run ----------
  const cellOf = (P, d) => Math.max(0, Math.min(P.gs.length - 1, Math.floor(d / CELL)));
  function init() {
    world = G.world;
    G.paths.forEach((P, pi) => {
      const n = Math.max(1, Math.ceil(P.len / CELL));
      P.gs = new Float32Array(n); P.pw = new Float32Array(n); P.cc = [];
      // the morning: mostly fresh, some runs skied a bit already; off piste: untouched powder, never groomed
      const base = P.off ? 0 : rr(0.65, 1);
      for (let i = 0; i < n; i++) {
        P.gs[i] = P.off ? 0 : Math.min(1, base + rr(-0.1, 0.1)); P.pw[i] = P.off ? rr(0.5, 0.9) : 0;
        const l = Math.min(CELL, P.len - i * CELL), a = pathAt(P, i * CELL + l / 2), b = pathAt(P, Math.min(P.len, (i + 1) * CELL)), f = pathAt(P, i * CELL);
        P.cc.push({ p: [a.p[0], hAt(a.p[0], a.p[1]), a.p[1]], yaw: Math.atan2(a.d[0], a.d[1]), dh: hAt(b.p[0], b.p[1]) - hAt(f.p[0], f.p[1]), l });
      }
      P.gMean = mean(P.gs); P.pMean = mean(P.pw);
    });
    cats.length = 0;
    PARK.forEach((pk, i) => cats.push({ id: i, p: [pk[0], hAt(pk[0], pk[1]), pk[1]], yaw: PARK_YAW, pitch: 0, mode: 'park', P: null, d: 0, dir: 1, to: null, called: false, honkT: 0 }));
    ready = true;
  }
  function mean(a) { let s = 0; for (const v of a) s += v; return s / a.length; }

  // ---------- skiing (game.js) ----------
  // how fast a guest goes here: fresh corduroy is quick, bumps slow, deep powder slows the less skilled
  function speedK(g, P) { if (!P.gs) return 1; const i = cellOf(P, g.d), gs = P.gs[i], pw = P.pw[i]; return clamp(0.86 + 0.18 * gs - pw * 0.4 * (1 - g.skill) + pw * 0.1 * g.skill, 0.6, 1.15); }
  // how much likelier a fall is: bumps, and powder for the less skilled
  function fallK(g, P) { if (!P.gs) return 1; const i = cellOf(P, g.d); return 1 + (1 - P.gs[i]) * 0.8 * (P.off ? 0 : 1) + P.pw[i] * (1 - g.skill) * 1.2; }
  // how much a guest wants this run: the groomed ones, or powder for the good skiers
  function appeal(g, P) { if (P.gMean == null) return 1; return g.skill > 0.6 ? 0.4 + P.gMean * 0.5 + P.pMean * 1.4 : 0.3 + P.gMean + P.pMean * 0.2; }

  // ---------- the snowcats ----------
  const working = () => G.clock >= 17 * 60 || G.clock < 6 * 60;
  const claimed = (P, me) => cats.some((c) => c !== me && c.P === P);
  // the run that most needs it, not too far, not someone else's
  // (roped: a run a player closed with the rope; it comes first, and only those when out by day)
  const roped = (P) => P.roped > G.t;
  function chooseRun(c, ropedOnly = false) {
    let best = null, bs = -1e9;
    for (const P of G.paths) {
      if (P.off || !P.gs || claimed(P, c) || (ropedOnly && !roped(P))) continue;
      const a = P.cc[0].p, b = P.cc[P.cc.length - 1].p, near = Math.min(flatD(c.p, a), flatD(c.p, b));
      const s = (1 - P.gMean) + P.pMean * 0.8 - near / 300 + rnd() * 0.05 + (roped(P) ? 0.5 : 0);
      if (s > bs) { bs = s; best = P; }
    }
    if (!best || bs < -0.1) return false;   // (everything is fresh)
    const a = best.cc[0].p, b = best.cc[best.cc.length - 1].p, fromTop = flatD(c.p, a) <= flatD(c.p, b);
    c.P = best; c.dir = fromTop ? 1 : -1; c.d = fromTop ? 0 : best.len; c.to = fromTop ? a : b; c.mode = 'drive';
    return true;
  }
  const flatD = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  // on the snow, nose and tail on the ground (the tracks follow the slope)
  function place(c, x, z) {
    const f = [Math.sin(c.yaw), Math.cos(c.yaw)], hf = hAt(x + f[0] * 1.6, z + f[1] * 1.6), hb = hAt(x - f[0] * 1.6, z - f[1] * 1.6);
    c.p = [x, (hf + hb) / 2, z]; c.pitch = mix(c.pitch, -Math.atan2(hf - hb, 3.2), 0.25);
  }
  function driveTo(c, to, speed, dt) {
    const d = [to[0] - c.p[0], to[2] - c.p[2]], l = Math.hypot(d[0], d[1]);
    if (l < 0.6) return true;
    c.yaw = angLerp(c.yaw, Math.atan2(d[0], d[1]), Math.min(1, dt * 2.5));
    const s = Math.min(l, speed * dt) * Math.max(0.2, Math.cos(angLerp(0, Math.atan2(d[0], d[1]) - c.yaw, 1)));   // (turns before it goes)
    place(c, c.p[0] + Math.sin(c.yaw) * s, c.p[2] + Math.cos(c.yaw) * s);
    return false;
  }
  function cat(c, dt) {
    if (c.honkT > 0) c.honkT -= dt;
    if (c.mode === 'player' || c.mode === 'remote') return;   // (the player drives it, catVeh; or a friend, remote)
    if (c.mode === 'park') {
      if ((working() || c.called) && chooseRun(c)) emit('engine', c.p);
      // by day: out for a run a player roped off, if it needs it
      else if (!working() && G.paths.some((P) => roped(P) && !claimed(P, c) && P.gs && (P.gMean < 0.85 || P.pMean > 0.3))) { c.called = true; if (chooseRun(c, true)) emit('engine', c.p); else c.called = false; }
      return;
    }
    if (c.mode === 'drive') { if (driveTo(c, c.to, 5, dt)) c.mode = 'groom'; return; }
    if (c.mode === 'home') {
      const pk = PARK[c.id];
      if (driveTo(c, [pk[0], 0, pk[1]], 5, dt)) { c.mode = 'park'; c.yaw = PARK_YAW; c.P = null; }
      return;
    }
    // grooming: along the run, every cell it passes fresh
    const P = c.P;
    c.d += c.dir * 3.2 * dt;
    const a = pathAt(P, clamp(c.d, 0, P.len));
    c.yaw = angLerp(c.yaw, Math.atan2(a.d[0] * c.dir, a.d[1] * c.dir), Math.min(1, dt * 4));
    place(c, a.p[0], a.p[1]);
    const i = cellOf(P, c.d - c.dir * 2);
    P.gs[i] = 1; P.pw[i] = 0;
    if ((sprayT -= dt) <= 0 && TOYS.puff && flatD(c.p, G.iso.target) < 40) { sprayT = 0.2; const f = [Math.sin(c.yaw), 0, Math.cos(c.yaw)]; TOYS.puff(add(c.p, add(scl(f, -2.7), [0, .1, 0])), 3, 0.5, 1.2); }
    if (c.d < 0 || c.d > P.len) {
      P.gMean = mean(P.gs); P.pMean = mean(P.pw);
      if (c.called) { c.called = false; c.mode = 'home'; c.P = null; }
      else if (!(working() && chooseRun(c))) { c.mode = 'home'; c.P = null; }
    }
  }

  // ---------- update ----------
  function update(dt) {
    if (!ready || world !== G.world) init();
    const snowing = G.lookName === 'snow';
    if (snowing) for (const P of G.paths) for (let i = 0; i < P.pw.length; i++) { P.pw[i] = Math.min(1, P.pw[i] + dt * (P.off ? 0.006 : 0.004)); if (!P.off) P.gs[i] = Math.max(0, P.gs[i] - dt * 0.0008); }
    // skiers wear the run under them and pack the powder
    for (const g of G.guests) {
      if (g.state !== 'ski') continue;
      const P = G.paths[g.path]; if (!P || !P.gs) continue;
      const i = cellOf(P, g.d);
      if (!P.off) P.gs[i] = Math.max(0, P.gs[i] - dt * 0.02 * (1 + P.diff * 0.2));
      P.pw[i] = Math.max(0, P.pw[i] - dt * (P.off ? 0.006 : 0.03));
    }
    if ((meanT -= dt) <= 0) { meanT = 1; for (const P of G.paths) { P.gMean = mean(P.gs); P.pMean = mean(P.pw); } }
    // how the snow feels, now and then, over a skier's head
    if ((moodT -= dt) <= 0) {
      moodT = 0.5;
      for (let k = 0; k < 6; k++) {
        const g = G.guests[Math.floor(rnd() * G.guests.length)];
        if (g.state !== 'ski' || g.mood || g.ctrl || g.remote) continue;
        const P = G.paths[g.path], i = cellOf(P, g.d);
        if (P.pw[i] > 0.5 && g.skill > 0.6) feel(g, '🤩');
        else if (!P.off && P.gs[i] > 0.9 && P.pw[i] < 0.3) feel(g, '😍');
        else if (!P.off && P.gs[i] < 0.2 && P.pw[i] < 0.3 && rnd() < 0.4) feel(g, '😬');
      }
    }
    for (const c of cats) cat(c, dt);
    // a camera following a snowcat (a tap) keeps it in the middle
    const I = G.iso; if (I.follow && cats.includes(I.follow) && !I.fly && G.mode === 'iso') I.target = vmix(I.target, I.follow.p, Math.min(1, dt * 3));
  }

  // ---------- tapping a snowcat: its card ----------
  function tap(x, y) {
    let best = null, bd = 56;
    for (const c of cats) { const s = project(add(c.p, [0, 1.2, 0])); const d = Math.hypot(s[0] - x, s[1] - y); if (s[2] < 1 && d < bd) { bd = d; best = c; } }
    if (!best) return false;
    best.honkT = 1.2; emit('honk', best.p);
    if (best.mode !== 'park') G.iso.follow = best;
    showVehCard(catCard(best), x, y);
    return true;
  }
  // out to groom by day (a tap on its card)
  function sendOut(c) {
    if (c.mode !== 'park' || working()) return false;
    c.called = true;
    if (chooseRun(c)) { toast(tr('🚜 Off to groom {run}!', { run: tr(c.P.name) })); G.iso.follow = c; emit('engine', c.p); return true; }
    c.called = false; toast(tr('🚜 Every run is fresh already!')); return false;
  }
  const catCard = (c) => ({
    title: '🚜 Snowcat', go: ['🎮 Drive!', () => DRIVE.start(catVeh(c))],
    extra: () => (c.mode === 'park' && !working() ? ['🚜 Groom a run', null, () => sendOut(c)] : null),
    status: () => (c.mode === 'player' ? tr('🎮 You are driving it') : c.mode === 'remote' ? tr('🎮 {friend} is driving it', { friend: c.by ? c.by.animal : '🙂' }) : c.mode === 'park' ? tr('🚜 Resting in its spot') : c.mode === 'home' || !c.P ? tr('🚜 Going home to rest') : tr('🚜 Grooming {run}', { run: tr(c.P.name) })),
  });

  // ---------- a friend drives one (net.js): it goes where their device says, and grooms here too ----------
  function remote(i, st, who) {
    const c = cats.find((c) => c.id === i);
    if (!c || c.mode === 'player') return;
    if (!st) { if (c.mode === 'remote') { c.by = null; c.mode = 'home'; } return; }
    if (c.mode !== 'remote') { c.mode = 'remote'; c.P = null; c.called = false; c.gd = 0; }
    c.gd = (c.gd || 0) + flatD(st.p, c.p);
    c.p = st.p; c.yaw = st.yaw; c.pitch = st.a; c.by = who;
    if (c.gd > 0.8) { c.gd = 0; groomUnder(c); }
  }

  // ---------- driving one yourself (drive.js) ----------
  // every run cell it passes over comes out fresh; the arrow points to the run that needs it most
  let groomT = 0;
  function groomUnder(c) {
    for (const P of G.paths) {
      if (P.off || !P.gs) continue;
      for (let i = 0; i < P.cc.length; i++) { const q = P.cc[i]; if (Math.abs(q.p[0] - c.p[0]) < 3 && Math.abs(q.p[2] - c.p[2]) < 3) { P.gs[i] = 1; P.pw[i] = 0; } }
    }
  }
  function worstRun(c) {
    let best = null, bs = -1e9;
    for (const P of G.paths) { if (P.off || !P.gs) continue; const s = (1 - P.gMean) + P.pMean * 0.8; if (s > bs) { bs = s; best = P; } }
    if (!best || bs < 0.05) return null;
    let q = best.cc[0]; for (const cc of best.cc) if (flatD(cc.p, c.p) < flatD(q.p, c.p)) q = cc;
    return { P: best, p: q.p };
  }
  function catVeh(c) {
    const R = () => m3mul(rY(c.yaw), rX(c.pitch || 0));
    return {
      obj: c, follow: c, icon: '🚜', hello: '🚜 You drive the snowcat! Drive over a run to groom it.',
      ui: { push: 'Go', pull: 'Stop', keys: '◀ ▶ turn · ▲ ▼ drive · E honk · V camera · Esc back' },
      take() { c.mode = 'player'; c.P = null; c.called = false; c.v = 0; emit('engine', c.p); },
      release() { c.mode = 'home'; c.v = 0; },   // (home to its spot by itself; out again if it's the grooming hours)
      pos: () => c.p, yaw: () => c.yaw,
      by: () => NET.driverOf('cat', c.id), net: () => ({ veh: 2, vi: c.id, p: c.p, yaw: c.yaw, a: c.pitch, v: c.v }),
      cockpit: () => ({ eye: add(c.p, m3v(R(), [0, 1.9, 0.35])), yaw: c.yaw, pitch: -0.2 - (c.pitch || 0), roll: 0 }),
      chase: { D: 9, up: 2, a: 0.38, look: 0.06 },
      step(dt, inp) {
        DRIVE.ground(c, inp, dt, { vmax: 6, vback: 3, acc: 1.2, coast: 1.6, brake: 4, turn: 1.1, len: 3.6, climb: 1.3 });
        if (Math.abs(c.v) > 0.4 && (groomT -= dt) <= 0) { groomT = 0.2; groomUnder(c); }
        if (Math.abs(c.v) > 0.4 && (sprayT -= dt) <= 0 && TOYS.puff) { sprayT = 0.2; const f = [Math.sin(c.yaw), 0, Math.cos(c.yaw)]; TOYS.puff(add(c.p, add(scl(f, -2.7), [0, .1, 0])), 3, 0.5, 1.2); }
      },
      sound: () => ['engine', Math.abs(c.v || 0) > 0.4 ? 1.3 : 2.6],
      action: () => ({ label: tr('📯 Honk'), run: () => { c.honkT = 1.2; emit('honk', c.p); } }),
      hud() { const w = worstRun(c); return w ? DRIVE.arrow(w.p, `🚜 ${tr(w.P.name)}`) : false; },
    };
  }

  // headlights ahead of a snowcat out after dark (game.js pickLamps): [x, y, z, reach, distance²]
  function lights(cand, d2) {
    if (!G.night) return;
    for (const c of cats) { if (c.mode === 'park') continue; const f = [Math.sin(c.yaw), 0, Math.cos(c.yaw)], p = add(c.p, scl(f, 5)); const d = d2(p); if (d < 4900) cand.push([p[0], c.p[1] + 2, p[2], 9, d - 30]); }
  }

  // ---------- drawing ----------
  function drawRuns(VW, cam) {
    for (const P of G.paths) {
      if (!P.cc) continue;
      for (let i = 0; i < P.cc.length; i++) {
        const cc = P.cc[i];
        if (!sphereIn(VW.P, cc.p, CELL)) continue;
        const ppm = VW.k / Math.max(1, len(sub(cc.p, cam.pos)));
        if (ppm < (Q.fx >= 5 ? 10 : 7)) continue;   // (too small to see the stripes; a lower quality level: sooner)
        const gs = P.gs[i], cover = 1 - Math.min(1, P.pw[i] * 1.4), R = m3mul(rY(cc.yaw), rX(-Math.atan2(cc.dh, cc.l)));
        const g = new Grp(add(cc.p, [0, 0.03, 0]), R);
        // corduroy: lines along the run, as strong as it is fresh
        const k = clamp((gs - 0.5) / 0.5, 0, 1) * cover;
        if (k > 0.05 && !P.off) {
          // (fewer stripes at the lower quality levels, none at the lowest: the bumps still show the wear)
          const col = vmix(C.piste, STRIPE, k), n = Q.fx >= 8 ? 0 : Q.fx >= 5 ? 4 : 9, w = P.w * 0.9;
          for (let j = 0; j < n; j++) g.box([-w + (j + 0.5) * 2 * w / n, 0, 0], [0.16, 0.03, cc.l * 0.98], col, MAT(.25), I3, false);
        }
        // bumps where it is worn (and not snowed over)
        const b = clamp((0.45 - gs) / 0.45, 0, 1) * cover;
        if (b > 0.1 && !P.off) {
          const h = mulberry32(P.cc.length * 131 + i * 7 + 3), nb = 1 + Math.round(b * 3);
          for (let j = 0; j < nb; j++) { const x = (h() * 2 - 1) * P.w * 0.75, z = (h() - .5) * cc.l; g.sph([x, 0.02, z], [1.1, 0.22 + 0.25 * b, 0.9], C.piste, MAT(.3)); }
        }
      }
    }
  }
  function drawCat(c, far) {
    const g = new Grp(add(c.p, [0, 0, 0]), m3mul(rY(c.yaw), rX(c.pitch))), out = c.mode !== 'park', lit = G.night || G.clock >= 17 * 60;
    if (far) { g.box([0, .9, 0], [2.4, 1.2, 3.6], CAT.body, MAT(.7)); g.box([0, .3, 0], [2.6, .6, 3.6], CAT.track, MAT(.5)); return; }
    for (const sx of [-1, 1]) {
      g.box([sx * 1.05, .32, 0], [.55, .6, 3.3], CAT.track, MAT(.5));
      for (const z of [-1.2, -.4, .4, 1.2]) g.cyl([sx * 1.35, .32, z], [.46, .08, .46], CAT.dark, MAT(.7), rZ(Math.PI / 2));
    }
    g.box([0, .88, -.1], [1.85, .58, 3.0], CAT.body, MAT(.75));
    const win = MAT(1, lit ? 0.9 : 0.05, 3), wc = lit ? C.warm : C.glass;
    if (!DRIVE.cockpit(c)) {   // (from the driver's seat: the cab around the camera stays out of the way)
      g.box([0, 1.62, .45], [1.5, .95, 1.3], CAT.body, MAT(.75));
      g.box([0, 1.75, 1.11], [1.3, .55, .04], wc, win); for (const sx of [-1, 1]) g.box([sx * .76, 1.75, .45], [.04, .55, 1.05], wc, win);
      g.box([0, 2.12, .45], [1.6, .08, 1.4], CAT.dark, MAT(.6));
    } else { g.box([0, 1.25, 1.0], [1.4, .18, .25], CAT.dark, MAT(.6)); for (const sx of [-1, 1]) g.box([sx * .76, 1.6, .45], [.06, .9, .1], CAT.body, MAT(.75)); }
    // the amber light on the roof turns while it works; headlights after dark
    const flash = out && Math.sin(G.t * 9 + c.id) > 0;
    g.cyl([0, 2.26, .2], [.22, .2, .22], CAT.beacon, MAT(.8, flash ? 3 : 0.2), I3, false);
    for (const sx of [-1, 1]) g.box([sx * .55, 2.2, 1.1], [.26, .14, .06], CAT.lamp, MAT(.8, out && lit ? 2.6 : 0.1), I3, false);
    // the blade in front, the tiller and its comb behind
    g.box([0, .55, 2.05], [3.7, .7, .14], CAT.blade, MAT(.85)); for (const sx of [-1, 1]) g.beam([sx * .6, .7, 1.4], [sx * .9, .6, 1.98], .12, CAT.dark, MAT(.7));
    g.box([0, .42, -1.95], [3.1, .38, .6], CAT.dark, MAT(.6)); g.box([0, .14, -2.35], [3.1, .05, .4], CAT.track, MAT(.4));
    if (c.honkT > 0) g.box([0, 2.9 + Math.sin(G.t * 12) * .05, .45], [.5, .5, .5], C.yellow, MAT(.9, 1.6), rY(G.t * 4), false);
  }
  function draw(cam) {
    if (!ready) return;
    const VW = viewOf(cam);
    drawRuns(VW, cam);
    for (const c of cats) { if (!sphereIn(VW.P, add(c.p, [0, 1, 0]), 3)) continue; drawCat(c, VW.k / Math.max(1, len(sub(c.p, cam.pos))) < 6); }
  }

  return { update, draw, tap, lights, speedK, fallK, appeal, remote, get cats() { return cats; } };
})();
