// Brickslope sledding: a hill south of the pond (below the little wood), with a rack of four plastic pulkas at the bottom.
//   you       ride (or walk) a skier to the rack and press 🛷 to take one. Go pulls it behind you; turn downhill and
//             press Go to sit down and push off. Steer as you slide; Stop digs your heels in. At the bottom, Go stands
//             you up to pull it back up. A slide from the top to the bottom of the hill gives a star. 🥾 gets off
//             (the pulka goes back on the rack), and so does the lift.
//   guests    now and then a guest takes a pulka, pulls it up beside the lane, slides down laughing, and goes again a
//             few times before putting it back
// Friends playing together see you on (or pulling) your pulka. Each device has its own guest sledders.
// Classic script, loaded after trash.js: it uses the game's globals (G, W, Grp, hAt, figure, ...).
// game.js calls SLEDS.update(dt), .draw(cam), .tap(x, y), .nearby(g), .step(g, dt, steer, push, brake) and .drop(g).
'use strict';
const SLEDS = (() => {
  const R = mulberry32(7373), rr = (a, b) => a + (b - a) * R();
  // the lane: from the top, LANE metres down along DIR (clear of trees, houses, runs and lifts; it ends a few metres
  // short of the railway, room to stop); the way back up beside it, and the rack at the bottom
  const TOP = [20, 65], YAW = 0.26, DIR = [Math.sin(YAW), Math.cos(YAW)], PERP = [DIR[1], -DIR[0]], LANE = 9;
  const lane = (d, o = 0) => [TOP[0] + DIR[0] * d + PERP[0] * o, TOP[1] + DIR[1] * d + PERP[1] * o];
  const BOT = lane(LANE), RACK = lane(LANE + 0.6, 2.8);
  const COLS = [hex('#EF4444'), hex('#F97316'), hex('#3B82F6'), hex('#22C55E')];
  const slots = [null, null, null, null];
  let recruitT = 8;
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const at = (x, z) => [x, hAt(x, z), z];
  const okHere = () => G.world !== 'isle' || isleIn(RACK[0], RACK[1], 2);

  function take(g, i) { slots[i] = g; g.sled = { col: COLS[i], i, sit: false }; }
  function release(g) { if (g.sled && slots[g.sled.i] === g) slots[g.sled.i] = null; g.sled = null; g.sl = null; g.sledMv = false; }

  // ---------- the player ----------
  function nearby(g) {
    if (g.state !== 'player' || !okHere()) return null;
    const d = flat(g.pos, at(RACK[0], RACK[1]));
    if (G.pl.sled) return d < 4 ? { type: 'sled', label: tr('🛷 Put the sled back'), run: () => { drop(g); setWalk(true, true); toast(tr('🛷 Thanks! Back on the rack.')); } } : null;
    if (d > 4) return null;
    const i = slots.indexOf(null);
    if (i < 0) return null;
    return { type: 'sled', label: tr('🛷 Take a sled'), run: () => {
      setWalk(false, true);
      take(g, i); G.pl.sled = true; G.pl.v = 0; g.walking = false; walkButton();
      emit('place', g.pos);
      toast(tr('🛷 Go pulls it up the hill. Turn round, Go again: wheee!'));
    } };
  }
  // off the sled (🥾, the lift, leaving): it goes back on the rack
  function drop(g) { if (g) release(g); G.pl.sled = false; }

  // riding: pulling it on foot, or sitting on it and sliding
  function step(g, dt, steer, push, brake) {
    const P = G.pl, s = g.sled;
    if (!s) { P.sled = false; return; }
    P.pushK = 0; P.pushPh = 0; P.roll = mix(P.roll, 0, Math.min(1, dt * 4));
    const f = [Math.sin(g.yaw), 0, Math.cos(g.yaw)];
    const slope = clamp((groundAvg(g.pos[0] - f[0], g.pos[2] - f[2]) - groundAvg(g.pos[0] + f[0] * 1.5, g.pos[2] + f[2] * 1.5)) / 2.5, -1.2, 1.4);
    P.slope = slope;
    if (!s.sit) {
      if (push && slope >= 0.05) { s.sit = true; P.v = Math.max(P.v, 1.4); emit('jump', g.pos); }
      else {
        const tv = push ? 1.9 * (1 - Math.max(0, -slope) * 0.5) : 0;
        P.v = mix(P.v, tv, Math.min(1, dt * (tv > P.v ? 5 : 9)));
        g.yaw += steer * 2.4 * dt;
      }
    }
    if (s.sit) {
      // (on the flat the snow holds it back harder: it stops before the railway at the bottom)
      let a = 9.8 * 0.55 * slope - (slope < 0.08 ? 1.8 : 0.5) - brake * 6 - 0.01 * P.v * P.v;
      if (push && slope >= 0.04 && P.v < 3) a += 2;
      P.v = clamp(P.v + a * dt, 0, 13);
      g.yaw += steer * (1.5 - Math.min(P.v, 12) * 0.05) * dt;
      if (push && slope < 0.04 && P.v < 0.6) { s.sit = false; P.v = 0; }   // at the bottom: up, to pull it back
    }
    const fw = [Math.sin(g.yaw), 0, Math.cos(g.yaw)];
    let nx = clamp(g.pos[0] + fw[0] * P.v * dt, G0 + 2, G0 + GS - 2), nz = clamp(g.pos[2] + fw[2] * P.v * dt, G0 + 2, G0 + GS - 2);
    if (G.world === 'isle' && !isleIn(nx, nz, 2.5)) { nx = g.pos[0]; nz = g.pos[2]; P.v *= Math.exp(-dt * 6); }
    const blocked = (x, z) => s.sit ? treeHit(x, z) || hAt(x, z) - g.pos[1] > 0.6 || inHouse(x, z) : walkBlocked(g, x, z);
    if (blocked(nx, nz)) {
      if (s.sit && P.v > 3 && G.t - (G.bumpT || 0) > 1.2) { G.bumpT = G.t; TOYS.bump(g, true); }
      if (!blocked(nx, g.pos[2])) nz = g.pos[2]; else if (!blocked(g.pos[0], nz)) nx = g.pos[0]; else { nx = g.pos[0]; nz = g.pos[2]; }
      P.v *= Math.exp(-dt * (s.sit ? 4 : 6));
    }
    g.pos = [nx, g.pos[1] + (hAt(nx, nz) - g.pos[1]) * Math.min(1, dt * 14), nz];
    g.sledMv = P.v > 0.3;
    // a slide from the top of the hill to the bottom: a star
    if (Math.hypot(g.pos[0] - TOP[0], g.pos[2] - TOP[1]) < 5) s.armed = true;
    if (s.armed && s.sit && P.v > 2 && Math.hypot(g.pos[0] - BOT[0], g.pos[2] - BOT[1]) < 5) { s.armed = false; WISHES.note('sled'); TOYS.give(1, tr('🛷 Wheee! What a ride!'), g.pos); }
    if (!P.dragging) { P.lookYaw *= Math.pow(0.4, dt); P.lookPitch *= Math.pow(0.4, dt); }
  }

  // ---------- guests on the hill ----------
  const UP = [lane(LANE, 1.4), lane(0.6, 1.4), TOP];
  function update(dt) {
    const P = G.pl;
    // the player took over a guest who had a pulka: it's theirs now
    const me = G.sel;
    if (me && me.ctrl && me.state === 'player' && me.sled && !P.sled) { P.sled = true; P.walk = false; me.walking = false; me.sl = null; walkButton(); }
    // a pulka whose guest went off to something else (the crowd shrinking, a friend riding them...) goes back
    slots.forEach((g, i) => {
      if (!g) return;
      const keep = g.ctrl ? P.sled && g === G.sel : g.state === 'sled' && !g.remote;
      if (!keep) { if (g.sled && g.sled.i === i) { g.sled = null; g.sl = null; } slots[i] = null; }
    });
    // now and then a guest nearby fancies a go
    if ((recruitT -= dt) <= 0) {
      recruitT = rr(18, 40);
      const busy = G.guests.filter((g) => g.state === 'sled').length;
      const i = slots.indexOf(null);
      if (!G.night && okHere() && busy < 3 && i >= 0) {
        const c = at(RACK[0], RACK[1]);
        const g = G.guests.find((o) => !o.ctrl && !o.remote && !o.hiding && o.id < G.crowd && ['toQueue', 'queue'].includes(o.state) && flat(o.pos, c) < 70 && R() < 0.15);
        if (g) { unqueue(g); g.state = 'sled'; g.sl = { ph: 'toRack', runs: 2 + Math.floor(R() * 3), k: 0, v: 0, d: 0, i }; slots[i] = g; }
      }
    }
    for (const g of G.guests) {
      if (g.state !== 'sled' || g.ctrl || g.remote) continue;
      const L = g.sl;
      if (!L) { joinQueue(g, nextLift(g.pos)); continue; }
      g.sledMv = true;
      switch (L.ph) {
        case 'toRack':
          if (stepTo(g, at(...lane(LANE + 0.6, 1.6)), 1.6, dt)) { take(g, L.i); L.ph = 'up'; L.k = 0; }
          break;
        case 'up': {
          const w = UP[L.k];
          if (stepTo(g, at(w[0], w[1]), 1.25, dt)) { if (++L.k >= UP.length) { L.ph = 'down'; L.d = 0; L.v = 0.6; g.sled.sit = true; emit('jump', g.pos); } }
          break;
        }
        case 'down': {
          // down the lane, faster on the steep bits, a little wobble; past the bottom, a slow stop on the flat
          const a = lane(L.d), b = lane(L.d + 1.5);
          const slope = clamp((hAt(a[0], a[1]) - hAt(b[0], b[1])) / 1.5, -0.5, 1.2);
          L.v = clamp(L.v + (L.d < LANE ? 9.8 * 0.5 * slope - 0.3 : -6) * dt, 0, 7.5);
          L.d += L.v * dt;
          const [x, z] = lane(L.d, Math.sin(L.d * 0.5 + g.id) * 0.35);
          g.pos = [x, hAt(x, z), z]; g.yaw = angLerp(g.yaw, YAW + Math.cos(L.d * 0.5 + g.id) * 0.18, Math.min(1, dt * 6));
          if (L.d > LANE && L.v <= 0.05) {
            feel(g, R() < 0.5 ? '😆' : '🤩');
            g.sled.sit = false;
            if (--L.runs <= 0 || G.night) L.ph = 'back'; else { L.ph = 'up'; L.k = 0; }
          }
          break;
        }
        case 'back':
          if (stepTo(g, at(...lane(LANE + 0.6, 1.6)), 1.4, dt)) { release(g); joinQueue(g, nextLift(g.pos)); }
          break;
      }
    }
  }

  // ---------- drawing ----------
  function pulka(p, yaw, col, pitch = 0) {
    const g = new Grp(p, m3mul(rY(yaw), rX(pitch))), M = MAT(0.95, 0.08);
    g.box([0, 0.06, 0], [0.62, 0.08, 1.15], col, M);
    for (const sx of [-1, 1]) g.box([sx * 0.31, 0.17, -0.02], [0.06, 0.22, 1.1], col, M);
    g.box([0, 0.18, -0.56], [0.62, 0.26, 0.06], col, M);
    g.box([0, 0.2, 0.66], [0.62, 0.06, 0.34], col, M, rX(-0.65));
    g.box([0, 0.14, 0.52], [0.3, 0.05, 0.05], C.white, MAT(0.6));
    return g;
  }
  const on = (p, yaw) => { const f = [Math.sin(yaw), 0, Math.cos(yaw)], hb = hAt(p[0] - f[0] * 0.5, p[2] - f[2] * 0.5), hf = hAt(p[0] + f[0] * 0.5, p[2] + f[2] * 0.5); return { y: (hb + hf) / 2, pitch: -Math.atan2(hf - hb, 1) }; };
  function draw(cam) {
    if (!okHere()) return;
    const VW = viewOf(cam);
    // the rack, with the pulkas nobody has taken leaning on it
    if (sphereIn(VW.P, [RACK[0], hAt(RACK[0], RACK[1]) + 1, RACK[1]], 3)) {
      const y = hAt(RACK[0], RACK[1]), g = new Grp([RACK[0], y, RACK[1]], rY(Math.atan2(-DIR[1], DIR[0])));
      for (const sx of [-1.7, 1.7]) g.box([sx, 0.6, 0], [0.12, 1.2, 0.12], C.wood, MAT(0.5));
      g.box([0, 1.15, 0], [3.6, 0.12, 0.14], C.wood, MAT(0.5));
      g.box([0, 1.55, 0.05], [1.6, 0.4, 0.06], C.white, MAT(0.5));
      g.box([0, 1.55, 0.09], [1.3, 0.12, 0.02], C.red, MAT(0.7));
      slots.forEach((s, i) => { if (s) return; const sub = g.sub([-1.2 + i * 0.8, 0.62, -0.32], rX(-1.25)); const q = pulkaIn(sub, COLS[i]); });
      // a flag at the top of the hill
      const fp = lane(0, -1.6), ty = hAt(fp[0], fp[1]);
      W.cyl([fp[0], ty + 1.2, fp[1]], [0.07, 2.4, 0.07], C.metal, MAT(0.8));
      W.box([fp[0] + PERP[0] * 0.4, ty + 2.15, fp[1] + PERP[1] * 0.4], [0.8, 0.5, 0.03], COLS[1], MAT(0.6), rY(YAW - Math.PI / 2));
    }
    // everyone on a pulka, or pulling one
    for (const g of G.guests) {
      if (!g.sled || !sphereIn(VW.P, g.pos, 2.5)) continue;
      const s = g.sled, o = g === G.sel ? [0, 0, 0] : g.off || [0, 0, 0], base = add(g.pos, o);
      if (s.sit) { const t = on(base, g.yaw); pulka([base[0], t.y + 0.02 + (g === G.sel ? G.pl.jy || 0 : g.jy || 0), base[2]], g.yaw, s.col, t.pitch); continue; }
      const f = [Math.sin(g.yaw), 0, Math.cos(g.yaw)], q = [base[0] - f[0] * 1.8, 0, base[2] - f[2] * 1.8], t = on(q, g.yaw);
      pulka([q[0], t.y + 0.02, q[2]], g.yaw, s.col, t.pitch);
      // the rope, from the hand to the front of the pulka
      const hand = g === G.sel && G.selHands && G.selHands[1] ? G.selHands[1] : [base[0] - f[0] * 0.15, base[1] + 0.75, base[2] - f[2] * 0.15];
      wbeam(hand, [q[0] + f[0] * 0.62, t.y + 0.25, q[2] + f[2] * 0.62], 0.025, C.yellow, MAT(0.6), 'cyl');
    }
  }
  // a pulka inside a group (on the rack)
  function pulkaIn(g, col) {
    const M = MAT(0.95, 0.08);
    g.box([0, 0.06, 0], [0.62, 0.08, 1.15], col, M);
    for (const sx of [-1, 1]) g.box([sx * 0.31, 0.17, -0.02], [0.06, 0.22, 1.1], col, M);
    g.box([0, 0.2, 0.66], [0.62, 0.06, 0.34], col, M, rX(-0.65));
  }

  // tapping the rack in the overview: a word about it
  function tap(x, y) {
    if (!okHere()) return false;
    const s = project([RACK[0], hAt(RACK[0], RACK[1]) + 1, RACK[1]]);
    if (s[2] > 1 || Math.hypot(s[0] - x, s[1] - y) > 40) return false;
    toast(tr('🛷 The sledding hill! Ride a skier over here and take a pulka.'));
    return true;
  }

  return { update, draw, tap, nearby, step, drop, COLS, get slots() { return slots; } };
})();
