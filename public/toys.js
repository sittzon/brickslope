// Brickslope toys: the playful side of the resort, for young players.
//   toy box     snowmen, jump ramps, cocoa stands and fireworks, put on the snow with a tap; guests react to them
//   stars       trails of gold stars along the runs, collected while riding
//   jumps       ramps launch the rider (and passing guests) into the air
//   silly stuff wave at a guest, give them a hat; trees and rock steps are soft bumps, not crashes
// Classic script, loaded after game.js and missions.js: it uses the game's globals (G, hAt, figure, toast, ...).
// game.js calls TOYS.update(dt), TOYS.draw(), TOYS.player(g, dt) and TOYS.tap(x, y).
'use strict';
const TOYS = (() => {
  const SAVE_KEY = 'brickslope.toys', MAX_TOYS = 12;
  const TOOLS = ['snowman', 'ramp', 'cocoa', 'fireworks'];
  const HATS = ['party', 'crown', 'top', 'antlers', null];
  const SPARK = ['#FF4D6D', '#FFD60A', '#4CC9F0', '#B5F44A', '#C77DFF', '#FF9F1C'].map(hex);
  const MUG = hex('#6B3E26'), FOAM = hex('#F3E3C3');

  const T = {
    items: [],      // placed toys: {kind, p, yaw, col, age, ...}
    stars: [],      // {p, taken (G.t when collected, or -1)}
    fx: [],         // particles: {p, v, life, max, s, col, em, g (gravity), drag}
    rockets: [],    // fireworks on their way up: {p, v, fuse, col}
    tool: null,     // the toy that the next tap puts down
    streak: 0, lastStar: -9,
  };
  const rnd = Math.random;
  const fwdOf = (yaw) => [Math.sin(yaw), 0, Math.cos(yaw)];
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  // a toy that goes melts down over half a second (t.melt counts down)
  const sizeOf = (t) => popIn(t.age) * (t.melt != null ? smooth(0, 0.5, t.melt) : 1);
  const melting = [];
  const popIn = (age) => { const t = clamp(age / 0.45, 0, 1), c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

  // ---------- stars ----------
  // little trails of five stars every 30 m or so down each marked run, weaving gently across it
  function makeStars() {
    T.stars = [];
    for (const P of G.paths) {
      if (P.off) continue;
      for (let d0 = 12; d0 < P.len - 10; d0 += 26 + rnd() * 10) {
        const side = (rnd() - 0.5) * P.w * 0.8;
        for (let i = 0; i < 5; i++) {
          const d = d0 + i * 2.4, a = pathAt(P, d), n = [-a.d[1], a.d[0]];
          const lat = side + Math.sin(i * 0.9) * P.w * 0.25, x = a.p[0] + n[0] * lat, z = a.p[1] + n[1] * lat;
          if (treeHit(x, z)) continue;
          T.stars.push({ p: [x, hAt(x, z) + 0.95, z], taken: -1, ph: rnd() * 6.28 });
        }
      }
    }
  }
  function drawStar(p, spin, s = 1, col = C.yellow, em = 1.7) {
    const g = new Grp(p, rY(spin));
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      g.box([Math.sin(a) * 0.17 * s, Math.cos(a) * 0.17 * s, 0], [0.15 * s, 0.36 * s, 0.1 * s], col, MAT(0.9, em), rZ(-a), false);
    }
  }

  // ---------- giving stars ----------
  // every 20 stars, a fireworks show near whoever is playing
  function give(n, msg, pos) {
    const before = G.stars;
    G.stars += n;
    emit('stars', pos || null);
    if (msg) toast(`⭐ +${n}  ${msg}`);
    if (Math.floor(G.stars / 20) > Math.floor(before / 20)) {
      const g = G.sel && G.mode === 'fps' ? G.sel : null;
      const at = g ? add(g.pos, scl(fwdOf(g.yaw), 18)) : G.iso.target;
      show([at[0], hAt(at[0], at[2]), at[2]], 9);
      setTimeout(() => { toast(`🎉 ${tr('{n} stars! Hooray!', { n: G.stars })}`); emit('yay', null); }, 600);
    }
  }

  // ---------- particles ----------
  function spawn(p, v, life, s, col, em = 0.3, gv = 6, drag = 1.5) {
    if (T.fx.length > Q.fxCap) return;
    T.fx.push({ p: [...p], v, life, max: life, s, col, em, g: gv, drag });
  }
  // a puff of snow (a bump, a landing, a toy going away)
  function puff(p, n = 14, up = 2.5, spread = 2.2) {
    for (let i = 0; i < n; i++) spawn(add(p, [(rnd() - .5) * .6, rnd() * .4, (rnd() - .5) * .6]), [(rnd() - .5) * spread, up * (0.4 + rnd()), (rnd() - .5) * spread], 0.6 + rnd() * 0.5, 0.12 + rnd() * 0.16, C.white, 0.3, 7, 2.5);
  }
  function sparkle(p, col = C.yellow) {
    for (let i = 0; i < 10; i++) { const a = rnd() * 6.28, u = rnd() * 2 - 1, r = Math.sqrt(1 - u * u); spawn(p, [Math.cos(a) * r * 2.5, u * 2.5 + 1, Math.sin(a) * r * 2.5], 0.45 + rnd() * 0.3, 0.1, col, 2.2, 2, 3); }
  }
  function burst(p) {
    const c1 = SPARK[Math.floor(rnd() * SPARK.length)], c2 = SPARK[Math.floor(rnd() * SPARK.length)];
    for (let i = 0; i < 64; i++) {
      const a = rnd() * 6.28, u = rnd() * 2 - 1, r = Math.sqrt(1 - u * u), sp = 5.5 + rnd() * 1.5;
      spawn(p, [Math.cos(a) * r * sp, u * sp, Math.sin(a) * r * sp], 1.4 + rnd() * 0.7, 0.24, i % 3 ? c1 : c2, 2.6, 2.2, 1.3);
    }
    emit('burst', p);
    // everyone nearby cheers
    for (const g of G.guests) if (flat(g.pos, p) < 45) g.cheerT = 2.6 + rnd();
  }
  // a fireworks show: n rockets from one spot, a few tenths of a second apart
  function show(p, n = 7) {
    for (const g of G.guests) if (flat(g.pos, p) < 45) g.cheerT = Math.max(g.cheerT || 0, 1);
    if (!T.items.some((t) => t.kind === 'fireworks' && flat(t.p, p) < 2)) T.items.push({ kind: 'fireworks', p: [p[0], hAt(p[0], p[2]), p[2]], yaw: 0, age: 0, life: 5, wob: 0, waveT: 0 });
    for (let i = 0; i < n; i++) setTimeout(() => {
      T.rockets.push({ p: add(p, [(rnd() - .5) * 1.5, 0.4, (rnd() - .5) * 1.5]), v: [(rnd() - .5) * 2, 11 + rnd() * 3, (rnd() - .5) * 2], fuse: 0.95 + rnd() * 0.3 });   // bursting about 10 m up, in view from the overview
      emit('launch', p);
    }, i * 420 + rnd() * 200);
  }

  // ---------- where a tap lands on the snow ----------
  function groundAt(sx, sy) {
    if (!G.VP) return null;
    const inv = m4inv(G.VP), nx = sx / innerWidth * 2 - 1, ny = 1 - sy / innerHeight * 2;
    const a = m4p(inv, [nx, ny, -1]), b = m4p(inv, [nx, ny, 1]);
    // march from the camera until the ray dips under the snow, then halve the step
    let prev = a;
    for (let i = 1; i <= 800; i++) {
      const p = vmix(a, b, i / 800);
      if (p[1] < hAt(p[0], p[2])) {
        let lo = prev, hi = p;
        for (let k = 0; k < 24; k++) { const m = vmix(lo, hi, 0.5); if (m[1] < hAt(m[0], m[2])) hi = m; else lo = m; }
        return [hi[0], hAt(hi[0], hi[2]), hi[2]];
      }
      prev = p;
    }
    return null;
  }
  const okGround = (x, z) => { const c = cellAt(Math.floor(x), Math.floor(z)); return !!c && !c.steep && (c.t === 'snow' || c.t === 'piste' || c.t === 'path') && !treeHit(x, z) && liftDist(x, z) > 3.5; };
  // the nearest marked run within reach: the point on its centre line and its direction
  function nearRun(x, z, reach) {
    let best = null;
    for (const P of G.paths) {
      if (P.off) continue;
      for (let i = 0; i < P.s.length - 1; i++) {
        const a = P.s[i], b = P.s[i + 1], vx = b[0] - a[0], vz = b[1] - a[1], L2 = vx * vx + vz * vz;
        const t = clamp(((x - a[0]) * vx + (z - a[1]) * vz) / L2, 0, 1), px = a[0] + vx * t, pz = a[1] + vz * t, d = Math.hypot(x - px, z - pz);
        if (d < P.w + reach && (!best || d < best.d)) { const L = Math.sqrt(L2); best = { d, P, c: [px, pz], dir: [vx / L, vz / L] }; }
      }
    }
    return best;
  }
  // which way is downhill here (for a ramp away from the runs)
  function downhill(x, z) { const gx = hAt(x + 1, z) - hAt(x - 1, z), gz = hAt(x, z + 1) - hAt(x, z - 1); return Math.atan2(-gx, -gz); }

  // ---------- placing ----------
  function add1(kind, x, z, yaw, extra = {}) {
    const t = Object.assign({ kind, p: [x, hAt(x, z), z], yaw, age: 0, col: JACK[Math.floor(rnd() * JACK.length)], wob: 0, waveT: 0 }, extra);
    T.items.push(t);
    // too many toys: the oldest one melts away
    const kept = T.items.filter((o) => o.kind !== 'fireworks');
    if (kept.length > MAX_TOYS) remove(kept[0]);
    return t;
  }
  function remove(t) {
    T.items.splice(T.items.indexOf(t), 1); t.melt = 0.5; melting.push(t);
    puff(add(t.p, [0, .6, 0]), 20, 2, 3);
    for (const g of G.guests) if (g.state === 'toy' && g.toy && g.toy.t === t) leaveToy(g);
  }
  function placeAt(kind, sx, sy) {
    const p = groundAt(sx, sy);
    if (!p) return false;
    let [x, , z] = p;
    // fireworks go off anywhere; the toys that stay need open snow
    if (kind !== 'fireworks' && !okGround(x, z)) { toast(tr('🙅 Not there. Try the snow!')); return false; }
    let yaw = G.iso.yaw;   // face the camera
    if (kind === 'ramp') {
      // a ramp near a run sits on it, pointing down it, so the skiers find it
      const r = nearRun(x, z, 6);
      if (r) {
        const n = [-r.dir[1], r.dir[0]], lat = clamp((x - r.c[0]) * n[0] + (z - r.c[1]) * n[1], -r.P.w * 0.5, r.P.w * 0.5);
        x = r.c[0] + n[0] * lat; z = r.c[1] + n[1] * lat; yaw = Math.atan2(r.dir[0], r.dir[1]);
      } else yaw = downhill(x, z);
    }
    // playing together: the server puts it down for everyone (the next snapshot brings it here too)
    if (kind === 'fireworks') { if (!NET.fireworks([x, hAt(x, z), z], 7)) show([x, hAt(x, z), z], 7); return true; }
    const col = JACK[Math.floor(rnd() * JACK.length)];
    if (NET.toy({ kind, x, z, yaw, col })) { puff([x, hAt(x, z) + .3, z], 16, 2.2, 2.6); emit('place', [x, hAt(x, z), z]); return true; }
    const t = add1(kind, x, z, yaw, { col });
    puff(add(t.p, [0, .3, 0]), 16, 2.2, 2.6);
    emit('place', t.p);
    save();
    return true;
  }

  // ---------- saving the toys on the device ----------
  function save() {
    if (NET.online) return;   // (together, the toys are the server's; this device keeps its own for playing alone)
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(T.items.filter((t) => t.kind !== 'fireworks').map((t) => ({ k: t.kind, x: +t.p[0].toFixed(2), z: +t.p[2].toFixed(2), y: +t.yaw.toFixed(3), c: JACK.indexOf(t.col) })))); } catch { /* no storage */ }
  }
  function load() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch { /* no storage */ }
    if (Array.isArray(saved)) {
      for (const s of saved) if (TOOLS.includes(s.k) && s.k !== 'fireworks') add1(s.k, s.x, s.z, s.y, { age: 9, col: JACK[s.c] || JACK[0] });
      return;
    }
    // a first visit: a few toys already out, so there is something to discover
    const easy = G.paths.filter((P) => !P.off && P.diff <= 1);
    for (const [i, f] of [[0, 0.35], [0, 0.7], [1, 0.5], [2, 0.45]]) {
      const P = easy[i % easy.length]; if (!P) continue;
      const a = pathAt(P, f * P.len); add1('ramp', a.p[0], a.p[1], Math.atan2(a.d[0], a.d[1]), { age: 9 });
    }
    for (const [i, f, kind] of [[0, 0.5, 'snowman'], [1, 0.85, 'cocoa'], [2, 0.25, 'snowman']]) {
      const P = easy[i % easy.length]; if (!P) continue;
      const a = pathAt(P, f * P.len), n = [-a.d[1], a.d[0]];
      spot: for (const side of [1, -1]) for (let e = P.w + 2.5; e < P.w + 7; e += 0.5) {
        const x = a.p[0] + n[0] * side * e, z = a.p[1] + n[1] * side * e;
        // facing the run
        if (okGround(x, z) && !T.items.some((o) => flat(o.p, [x, 0, z]) < 3)) { add1(kind, x, z, Math.atan2(-n[0] * side, -n[1] * side), { age: 9 }); break spot; }
      }
    }
  }

  // ---------- playing together: the server's toys replace these (kept by id, so a toy that stays keeps its wobble) ----------
  function sync(list) {
    const byId = new Map(T.items.filter((t) => t.id != null).map((t) => [t.id, t])), first = !T.synced;
    const next = list.map((s) => byId.get(s.id) || { kind: s.kind, id: s.id, p: [s.x, hAt(s.x, s.z), s.z], yaw: s.yaw, col: s.col, age: first ? 9 : 0, wob: 0, waveT: 0, fresh: !first });
    for (const t of T.items) if (t.kind !== 'fireworks' && !next.includes(t)) { if (!first) { puff(add(t.p, [0, .6, 0]), 20, 2, 3); t.melt = 0.5; melting.push(t); } for (const g of G.guests) if (g.state === 'toy' && g.toy && g.toy.t === t) leaveToy(g); }
    for (const t of next) if (t.fresh) { t.fresh = false; puff(add(t.p, [0, .3, 0]), 16, 2.2, 2.6); }
    T.items = [...next, ...T.items.filter((t) => t.kind === 'fireworks')];
    T.synced = true;
  }

  // ---------- guests and the toys ----------
  function cocoaSlot(t, j) { const f = fwdOf(t.yaw), r = [f[2], 0, -f[0]]; return add(t.p, add(scl(f, 1.9 + Math.floor(j / 3) * 0.9), scl(r, (j % 3 - 1) * 0.9))); }
  function leaveToy(g) { const drank = g.toy && g.toy.phase === 'drink'; g.toy = null; g.arms = null; g.goal = null; if (drank) feel(g, '😋'); joinQueue(g, nextLift(g.pos)); }
  // a guest goes to stand t for a cup, in the first free place in front of it (at most six at a time)
  function visit(g, t) {
    const at = G.guests.filter((o) => o.state === 'toy' && o.toy && o.toy.t === t);
    if (at.length >= 6) return false;
    const used = new Set(at.map((o) => o.toy.slot));
    let slot = 0; while (used.has(slot)) slot++;
    unqueue(g); g.state = 'toy'; g.toy = { t, phase: 'walk', slot, timer: 6 + rnd() * 5 };
    return true;
  }
  // a cold or hungry guest at the bottom of a run: the nearest stand within reach (game.js afterRun)
  function visitNear(g, maxD) {
    const near = T.items.filter((t) => t.kind === 'cocoa' && flat(g.pos, t.p) < maxD).sort((a, b) => flat(g.pos, a.p) - flat(g.pos, b.p));
    return near.some((t) => visit(g, t));
  }
  function guests(dt) {
    const snowmen = T.items.filter((t) => t.kind === 'snowman'), ramps = T.items.filter((t) => t.kind === 'ramp');
    for (const g of G.guests) {
      if (g.ctrl) { g.jy = 0; continue; }
      if (g.remote) { g.arms = g.cheerT > 0 ? [[-2.8, .35], [-2.8, .35]] : null; if (g.cheerT > 0) g.cheerT -= dt; continue; }   // (a friend's skier: their device moves it)
      // jumps: a skier crossing a ramp flies; good skiers spin
      if (g.jt > 0) {
        g.jt -= dt; const u = 1 - Math.max(0, g.jt) / g.jd;
        g.jy = 4 * g.jh * u * (1 - u); g.spinA = g.spin * u;
        if (g.jt <= 0) { g.jy = 0; g.spinA = 0; puff(g.pos, 10, 1.6, 2.4); }
      } else if (g.state === 'ski') {
        const f = fwdOf(g.yaw);
        for (const t of ramps) {
          const d = sub(g.pos, t.p), tf = fwdOf(t.yaw), along = d[0] * tf[0] + d[2] * tf[2], side = d[0] * tf[2] - d[2] * tf[0];
          if (Math.abs(side) < 1.6 && along > 0.6 && along < 1.6 && f[0] * tf[0] + f[2] * tf[2] > 0.3) {
            g.jd = 0.9 + g.skill * 0.4; g.jt = g.jd; g.jh = 0.9 + g.skill * 1.3; g.spin = g.skill > 0.55 ? Math.PI * 2 * (rnd() < .5 ? 1 : -1) : 0;
            if (flat(g.pos, G.iso.target) < 40) emit('jump', g.pos);
            break;
          }
        }
      }
      // a wave at the snowmen
      if (!(g.waveT > 0) && G.t > (g.waveCd || 0) && ['ski', 'toQueue', 'queue', 'toLodge', 'toPiste'].includes(g.state)) {
        for (const t of snowmen) if (flat(g.pos, t.p) < 5) { g.waveT = 2; g.waveCd = G.t + 25; t.waveT = 2; break; }
      }
      // cocoa
      if (g.state === 'toy' && g.toy) {
        const o = g.toy;
        if (!T.items.includes(o.t)) { leaveToy(g); continue; }
        if (o.phase === 'walk') { if (stepTo(g, cocoaSlot(o.t, o.slot), 2.4, dt)) o.phase = 'drink'; }
        else {
          g.yaw = angLerp(g.yaw, o.t.yaw + Math.PI, Math.min(1, dt * 4));
          // a hot cup: warm again, less hungry, a little rest
          const N = needsOf(g); N.cold = Math.max(0, N.cold - dt * 0.12); N.hungry = Math.max(0, N.hungry - dt * 0.06); N.tired = Math.max(0, N.tired - dt * 0.02);
          if ((o.timer -= dt) <= 0) leaveToy(g);
        }
      }
      // what the arms are doing
      if (g.cheerT > 0) { g.cheerT -= dt; const w = Math.sin(G.t * 9 + g.id) * 0.25; g.arms = [[-2.8 + w, 0.35], [-2.8 - w, 0.35]]; }
      else if (g.waveT > 0) { g.waveT -= dt; g.arms = [[-0.4, 0.15], [-2.7 + Math.sin(G.t * 10) * 0.5, 0.35]]; }
      else if (g.state === 'toy' && g.toy && g.toy.phase === 'drink') g.arms = [[-1.5 + Math.max(0, Math.sin(G.t * 1.5 + g.id)) * 0.5, 0.1], [0.05, 0.08]];
      else if (g.state !== 'hidden') g.arms = null;   // (a hiding guest peeks out: missions.js)
    }
    // the cocoa stands call skiers over now and then
    for (const t of T.items) {
      if (t.kind !== 'cocoa' || (t.callT = (t.callT || 2) - dt) > 0) continue;
      t.callT = 2.5 + rnd() * 2;
      // the cold and hungry first, from further away; else anyone skiing by
      const free = (g) => !g.ctrl && !g.remote && !g.hiding && g.state === 'ski';
      const needy = G.guests.filter((g) => free(g) && flat(g.pos, t.p) < 40 && (needsOf(g).cold > 0.45 || needsOf(g).hungry > 0.45));
      const pool = needy.length ? needy : G.guests.filter((g) => free(g) && flat(g.pos, t.p) < 22);
      const g = pool[Math.floor(rnd() * pool.length)];
      if (!g) continue;
      if (visit(g, t) && needy.length) g.goal = needsOf(g).cold > needsOf(g).hungry ? 'cold' : 'hungry';
    }
  }

  // ---------- the player: stars, ramps, landing ----------
  function player(g, dt) {
    const P = G.pl;
    P.jy = P.jy || 0; P.jv = P.jv || 0;
    const f = fwdOf(g.yaw);
    // up a ramp, then off the lip
    let on = null, rh = 0;
    for (const t of T.items) {
      if (t.kind !== 'ramp') continue;
      const d = sub(g.pos, t.p), tf = fwdOf(t.yaw), along = d[0] * tf[0] + d[2] * tf[2], side = d[0] * tf[2] - d[2] * tf[0];
      if (Math.abs(side) < 1.25 && along > -1.4 && along < 1.4 && P.v > 0.8 && f[0] * tf[0] + f[2] * tf[2] > 0.2) { on = t; rh = (along + 1.4) / 2.8 * 0.9; }
    }
    if (on && P.jv <= 0 && P.jy <= rh + 0.05) { P.jy = rh; P.jv = 0; P.ramp = on; }
    else if (P.ramp && !on) {
      P.ramp = null;
      if (P.jy > 0.5) { P.jv = clamp(2.5 + P.v * 0.42, 3.5, 8); P.air = 0; emit('jump', g.pos); }
    }
    if (!on && (P.jy > 0 || P.jv > 0)) {
      P.air = (P.air || 0) + dt;
      P.jv -= 9.8 * 0.7 * dt; P.jy += P.jv * dt;
      if (P.jy <= 0) {
        P.jy = 0; P.jv = 0;
        puff(g.pos, 18, 2.2, 3); emit('land', g.pos);
        if (P.air > 0.8) give(1, tr(P.air > 1.5 ? 'Super jump!' : 'Nice jump!'), g.pos);
        P.air = 0;
      }
    }
    // stars
    const head = g.pos[1] + P.jy + 0.8;
    for (const s of T.stars) {
      if (s.taken >= 0) continue;
      if (Math.abs(s.p[0] - g.pos[0]) > 1.6 || Math.abs(s.p[2] - g.pos[2]) > 1.6) continue;
      if (flat(s.p, g.pos) < 1.5 && Math.abs(s.p[1] - head) < 1.8) {
        s.taken = G.t;
        T.streak = G.t - T.lastStar < 2.5 ? T.streak + 1 : 1; T.lastStar = G.t;
        sparkle(s.p); emit('star', s.p);
        give(1, null, s.p);
        if (T.streak === 5) toast(tr('✨ A whole trail!'));
      }
    }
    // the snowmen wave back at you
    for (const t of T.items) if (t.kind === 'snowman' && !(t.waveT > 0) && flat(t.p, g.pos) < 6) t.waveT = 2.5;
  }
  // a soft bump: a tree drops its snow on you, or you bounce off a rock step
  function bump(g, tree) {
    const f = fwdOf(g.yaw);
    puff(add(g.pos, add(scl(f, 0.6), [0, tree ? 2.2 : 0.6, 0])), tree ? 26 : 14, tree ? 0.5 : 2, 2.5);
    emit('boing', g.pos);
  }

  // ---------- update and draw ----------
  function update(dt) {
    for (let i = melting.length - 1; i >= 0; i--) if ((melting[i].melt -= dt) <= 0) melting.splice(i, 1);
    for (const t of T.items) { t.age += dt; if (t.wob > 0) t.wob = Math.max(0, t.wob - dt * 1.2); if (t.waveT > 0) t.waveT -= dt; }
    for (const t of T.items.slice()) if (t.kind === 'fireworks' && (t.life -= dt) <= 0) T.items.splice(T.items.indexOf(t), 1);
    for (const s of T.stars) if (s.taken >= 0 && G.t - s.taken > 45) s.taken = -1;
    for (const r of T.rockets) {
      r.v[1] -= 4 * dt; r.p = add(r.p, scl(r.v, dt)); r.fuse -= dt;
      spawn(r.p, [(rnd() - .5) * .5, -1, (rnd() - .5) * .5], 0.35, 0.1, C.warm, 2.2, 1, 2);
      if (r.fuse <= 0) burst(r.p);
    }
    T.rockets = T.rockets.filter((r) => r.fuse > 0);
    for (const p of T.fx) {
      const k = Math.exp(-p.drag * dt);
      p.v = [p.v[0] * k, p.v[1] * k - p.g * dt, p.v[2] * k];
      p.p = add(p.p, scl(p.v, dt)); p.life -= dt;
      const gh = hAt(p.p[0], p.p[2]); if (p.p[1] < gh) { p.p[1] = gh; p.v = [p.v[0] * .3, 0, p.v[2] * .3]; }
    }
    T.fx = T.fx.filter((p) => p.life > 0);
    guests(dt);
  }

  function drawSnowman(t) {
    const k = sizeOf(t), w = Math.sin(G.t * 16) * t.wob * 0.18;
    const g = new Grp(t.p, m3mul(rY(t.yaw), rZ(w)));
    const S = (v) => v.map((x) => x * k), snow = MAT(0.2);
    g.sph(S([0, .42, 0]), S([.95, .85, .95]), C.white, snow);
    g.sph(S([0, 1.12, 0]), S([.68, .62, .68]), C.white, snow);
    g.sph(S([0, 1.66, 0]), S([.48, .46, .48]), C.white, snow);
    for (const sx of [-1, 1]) g.sph(S([sx * .09, 1.74, .2]), S([.07, .07, .05]), C.black, MAT(.8));
    g.cone(S([0, 1.66, .38]), S([.09, .3, .09]), C.orange, MAT(.6), rX(Math.PI / 2));
    for (let i = 0; i < 3; i++) g.sph(S([0, .95 + i * .17, .33 - Math.abs(i - 1) * .02]), S([.07, .07, .05]), C.black, MAT(.8));
    // smile
    for (let i = -2; i <= 2; i++) g.sph(S([i * .055, 1.58 - (2 - Math.abs(i)) * .02, .22]), S([.035, .035, .03]), C.black, MAT(.8));
    g.cyl(S([0, 1.42, 0]), S([.52, .1, .52]), t.col, MAT(.4));
    g.box(S([.18, 1.28, .24]), S([.12, .26, .05]), t.col, MAT(.4), rZ(.2));
    g.cyl(S([0, 1.9, 0]), S([.46, .04, .46]), C.black, MAT(.7));
    g.cyl(S([0, 2.06, 0]), S([.3, .32, .3]), C.black, MAT(.7));
    g.cyl(S([0, 1.95, 0]), S([.31, .06, .31]), t.col, MAT(.6));
    // stick arms; one waves when someone goes by
    const wave = t.waveT > 0 ? Math.sin(G.t * 9) * .25 : 0;
    g.beam(S([-.3, 1.15, 0]), S([-.85, 1.35, 0]), .05 * k, C.trunk, MAT(.7), 'cyl');
    g.beam(S([.3, 1.15, 0]), S(t.waveT > 0 ? [.75 + wave, 1.75, 0] : [.85, 1.35, 0]), .05 * k, C.trunk, MAT(.7), 'cyl');
  }
  function drawRamp(t) {
    const k = sizeOf(t), g = new Grp(t.p, rY(t.yaw)), S = (v) => v.map((x) => x * k);
    g.box(S([0, .44, 0]), S([2.3, .18, 2.9]), C.orange, MAT(.85), rX(-0.32));
    for (const sx of [-1, 1]) g.box(S([sx * 1.05, .5, 0]), S([.2, .2, 2.92]), C.yellow, MAT(.85), rX(-0.32));
    g.box(S([0, .4, .95]), S([2.2, .8, .9]), C.wood, MAT(.6));
    for (const sx of [-1, 1]) {
      g.cyl(S([sx * 1.2, 1.25, 1.25]), S([.06, 1.4, .06]), C.dgrey, MAT(.8));
      g.box(S([sx * 1.2 - sx * .25, 1.75, 1.25]), S([.45, .3, .04]), sx < 0 ? C.red : C.blue, MAT(.6, .3));
    }
  }
  function drawCocoa(t) {
    const k = sizeOf(t), g = new Grp(t.p, rY(t.yaw)), S = (v) => v.map((x) => x * k);
    g.box(S([0, .5, 0]), S([2.2, 1, 1.1]), C.wood, MAT(.6));
    g.box(S([0, 1.04, .05]), S([2.3, .08, 1.2]), C.cream, MAT(.5));
    g.box(S([0, .55, .56]), S([1.6, .5, .02]), C.white, MAT(.5));
    for (const sx of [-1, 1]) g.box(S([sx * 1.02, 1.55, -.45]), S([.12, 1, .12]), C.wood2, MAT(.6));
    for (let i = 0; i < 5; i++) g.box(S([-0.92 + i * 0.46, 2.08, 0.05]), S([.46, .12, 1.6]), i % 2 ? C.white : C.red, MAT(.5), rX(-.18));
    // the big mug on top, steaming
    g.cyl(S([0, 2.62, 0]), S([.56, .62, .56]), MUG, MAT(.8));
    g.cyl(S([0, 2.94, 0]), S([.5, .04, .5]), FOAM, MAT(.4));
    g.box(S([.36, 2.62, 0]), S([.14, .34, .1]), MUG, MAT(.8));
    for (let i = 0; i < 3; i++) { const u = (G.t * .5 + i / 3) % 1; g.sph(S([Math.sin(u * 7 + i) * .12, 3.05 + u * .9, 0]), S([.2 * (1 - u) + .05, .2 * (1 - u) + .05, .2 * (1 - u) + .05]), C.white, MAT(.1, .15), I3, false); }
    for (const sx of [-.7, -.45, .55]) g.cyl(S([sx, 1.14, .3]), S([.12, .14, .12]), C.white, MAT(.7));
    const wave = Math.sin(G.t * 2) > .7 ? Math.sin(G.t * 10) * .5 : 0;
    figure(g.at(S([0, 0, -.25])), t.yaw, { scale: k, jacket: C.red, head: 'beanie', beanie: C.white, skin: SKIN[1], pants: C.black, arms: [[-.6, .1], [-2.4 + wave, .3]] });
  }
  function drawLauncher(t) {
    const g = new Grp(t.p, I3);
    g.box([0, .2, 0], [.8, .4, .8], C.dgrey, MAT(.7));
    for (const [x, z] of [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]]) g.cyl([x, .55, z], [.14, .4, .14], C.red, MAT(.8));
  }
  function draw() {
    for (const t of [...T.items, ...melting]) {
      if (t.kind === 'snowman') drawSnowman(t);
      else if (t.kind === 'ramp') drawRamp(t);
      else if (t.kind === 'cocoa') drawCocoa(t);
      else if (t.kind === 'fireworks') drawLauncher(t);
    }
    // stars: only the near ones while riding
    const near = G.mode === 'fps' && G.sel ? G.sel.pos : null;
    for (const s of T.stars) {
      if (s.taken >= 0 || (near && flat(s.p, near) > 70)) continue;
      drawStar(add(s.p, [0, Math.sin(G.t * 2 + s.ph) * .12, 0]), G.t * 2 + s.ph);
    }
    for (const r of T.rockets) W.box(r.p, [.14, .4, .14], C.warm, MAT(.9, 2), I3, false);
    for (const p of T.fx) { const s = p.s * Math.min(1, p.life / Math.min(.5, p.max)); W.box(p.p, [s, s, s], p.col, MAT(.6, p.em), I3, false); }
    // cups in the hands of the cocoa drinkers
    for (const g of G.guests) if (g.state === 'toy' && g.toy && g.toy.phase === 'drink') {
      const f = fwdOf(g.yaw), r = [f[2], 0, -f[0]];
      W.cyl(add(g.pos, add(add(scl(f, .3), scl(r, .22)), [0, 1.05 + Math.max(0, Math.sin(G.t * 1.5 + g.id)) * .2, 0])), [.12, .15, .12], C.white, MAT(.7));
    }
  }

  // ---------- taps and buttons ----------
  // a tap in the overview: put the chosen toy down, or poke a toy that is already there
  function tap(x, y) {
    if (T.tool) { if (placeAt(T.tool, x, y) && T.tool === 'fireworks') setTool(null); return true; }
    let best = null, bd = 46;
    for (const t of T.items) { const s = project(add(t.p, [0, 1, 0])); const d = Math.hypot(s[0] - x, s[1] - y); if (s[2] < 1 && d < bd) { bd = d; best = t; } }
    if (!best) return false;
    best.wob = 1; best.waveT = 2.5; emit('boing', best.p); puff(add(best.p, [0, 1.6, 0]), 10, 2, 2);
    if (best.kind === 'cocoa') sparkle(add(best.p, [0, 3, 0]), C.warm);
    return true;
  }
  function setTool(tool) {
    T.tool = T.tool === tool ? null : tool;
    document.querySelectorAll('[data-tool]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool === T.tool)));
    document.getElementById('toolHint').hidden = !T.tool;
    document.getElementById('c').style.cursor = T.tool ? 'crosshair' : 'grab';
  }
  function wave(g) { if (!g) return; g.waveT = 2.5; g.waveCd = G.t + 5; emit('wave', g.pos); }
  function hat(g) {
    if (!g) return;
    if (g.hiding) { toast(tr('👑 That crown stays on!')); return; }
    if (g.remote) return;   // (a friend picks their own hat)
    const i = HATS.indexOf(g.app.hat ?? null);
    g.app.hat = HATS[(i + 1) % HATS.length];
    puff(add(g.pos, [0, 1.6, 0]), 8, 1.5, 1.5); sparkle(add(g.pos, [0, 1.8, 0]), SPARK[Math.floor(rnd() * SPARK.length)]);
    emit('place', g.pos);
  }

  function init() {
    makeStars(); load();
    document.querySelectorAll('[data-tool]').forEach((b) => { b.onclick = () => setTool(b.dataset.tool); });
  }
  return { state: T, init, update, draw, player, bump, tap, setTool, wave, hat, give, show, placeAt, sync, visitNear, puff, get tool() { return T.tool; }, get streak() { return T.streak; }, get items() { return T.items; } };
})();
