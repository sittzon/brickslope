// Brickslope toys: the playful side of the resort, for young players.
//   toy box     snowmen, jump ramps, cocoa stands and fireworks, put on the snow with a tap; guests react to them
//   steering    toys that change what the resort does: a bonfire (cold guests gather round it; it lights the snow at
//               night), a music speaker (guests nearby dance, some come over to), a rope across a run (closed: guests
//               pick other runs, and a snowcat comes to groom it; tap the rope to open the run again) and a snow
//               gun (fresh snow on the run in front of it, which the good skiers go looking for)
//   stars       trails of gold stars along the runs, collected while riding
//   jumps       ramps launch the rider (and passing guests) into the air
//   silly stuff wave at a guest, give them a hat; trees and rock steps are soft bumps, not crashes
// Classic script, loaded after game.js and missions.js: it uses the game's globals (G, hAt, figure, toast, ...).
// game.js calls TOYS.update(dt), TOYS.draw(), TOYS.player(g, dt) and TOYS.tap(x, y).
'use strict';
const TOYS = (() => {
  const SAVE_KEY = 'brickslope.toys', MAX_TOYS = 12;
  const TOOLS = ['snowman', 'ramp', 'cocoa', 'fireworks', 'bonfire', 'speaker', 'rope', 'cannon'];
  // the toys guests go to and stay at a while: how many at once, how long, what it does for them, how they feel after
  const STAY = { cocoa: { n: 6, t: [6, 11], e: '😋' }, bonfire: { n: 8, t: [8, 14], e: '😊' }, speaker: { n: 10, t: [10, 18], e: '🥳' },
    hotdog: { n: 6, t: [6, 11], e: '😋' }, rink: { n: 6, t: [14, 24], e: '😆' },   // (from here: built with stars, build.js)
    waffle: { n: 6, t: [6, 11], e: '😋' }, carousel: { n: 6, t: [12, 20], e: '😆' },
    slide: { n: 4, t: [16, 26], e: '😆' }, stage: { n: 10, t: [12, 20], e: '🥳' }, tower: { n: 5, t: [12, 18], e: '🤩' }, balloon: { n: 3, t: [999, 999], e: '🤩' } };
  // the slide's ladder, top and run-out (its own frame: x across, z along), and the balloon's flight:
  // boarding on the ground, up, a while up there, down, and off (a 76 s round)
  const SLIDE = { foot: [-1.3, 0, -.9], top: [-1.3, 2.05, -.9], end: [1.6, .15, 1.9], climb: 2, sit: .6, down: 1.5, back: 2.6 };
  const BALLOON = { T: 76, board: 20, up: 38, stay: 50, down: 68, H: 20 };
  function balloonAt(t) {
    const B = BALLOON, k = ((G.liftT || G.t) + (t.p[0] * 7.3 + t.p[2] * 3.1)) % B.T, e = (u) => u * u * (3 - 2 * u);
    const y = k < B.board ? 0 : k < B.up ? e((k - B.board) / (B.up - B.board)) * B.H : k < B.stay ? B.H : k < B.down ? (1 - e((k - B.stay) / (B.down - B.stay))) * B.H : 0;
    return { k, y, board: k < B.board - 1, burn: k >= B.board && k < B.up + 2 };
  }
  // a place in a built thing's own frame, in the world
  const local = (t, v) => { const c = Math.cos(t.yaw), s2 = Math.sin(t.yaw); return [t.p[0] + v[0] * c + v[2] * s2, t.p[1] + v[1], t.p[2] - v[0] * s2 + v[2] * c]; };
  const HATS = ['party', 'crown', 'top', 'antlers', null];
  const SPARK = ['#FF4D6D', '#FFD60A', '#4CC9F0', '#B5F44A', '#C77DFF', '#FF9F1C'].map(hex);
  const MUG = hex('#6B3E26'), FOAM = hex('#F3E3C3'), FLAME = [hex('#FF6A00'), hex('#FFB000'), hex('#FFE066')], STONE = hex('#7C838B'), LOG = hex('#6B4226');
  const DISCO = ['#FF4D6D', '#FFD60A', '#4CC9F0', '#B5F44A', '#C77DFF'].map(hex);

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
      if (p[1] < hAt(p[0], p[2]) && !(onSky(p[0], p[2]) && p[1] < SKY.y - 3)) {   // (under Penguin Island is only air)
        let lo = prev, hi = p;
        for (let k = 0; k < 24; k++) { const m = vmix(lo, hi, 0.5); if (m[1] < hAt(m[0], m[2])) hi = m; else lo = m; }
        return [hi[0], hAt(hi[0], hi[2]), hi[2]];
      }
      prev = p;
    }
    return null;
  }
  const okGround = (x, z) => { const c = cellAt(Math.floor(x), Math.floor(z)); return !!c && x < SKY.x && Math.hypot(x - SKY.dock[0], z - SKY.dock[1]) > 4 && !c.steep && (c.t === 'snow' || c.t === 'piste' || c.t === 'path') && !treeHit(x, z) && liftDist(x, z) > 3.5; };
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
    // too many toys: the oldest one melts away (what was built with stars stays: build.js)
    const kept = T.items.filter((o) => o.kind !== 'fireworks' && !o.perm);
    if (kept.length > MAX_TOYS) remove(kept[0]);
    return t;
  }
  // the run a rope is across (worked out once)
  function ropeRun(t) { if (t.run === undefined) { const r = nearRun(t.p[0], t.p[2], 1); t.run = r ? r.P : null; } return t.run; }
  // taking a toy away (a tap on a rope): for everyone when playing together
  function takeAway(t) {
    if (t.kind === 'rope' && ropeRun(t)) toast(tr('🟢 {run} is open again', { run: tr(ropeRun(t).name) }));
    emit('place', t.p);
    if (t.id != null && NET.untoy(t.id)) { puff(add(t.p, [0, .6, 0]), 12, 2, 2); return; }
    remove(t); save();
  }
  // a toy moved somewhere else (build.js): for everyone when playing together (taken away there, put down here)
  function moveToy(t, sp) {
    if (t.kind === 'rope' && ropeRun(t) && sp.run !== ropeRun(t)) toast(tr('🚧 {run} is closed', { run: tr(sp.run.name) }));
    if (t.id != null && NET.online) { NET.untoy(t.id); NET.toy({ kind: t.kind, x: sp.x, z: sp.z, yaw: sp.yaw, col: t.col }); emit('place', t.p); return; }
    for (const g of G.guests) if (g.state === 'toy' && g.toy && g.toy.t === t) leaveToy(g);
    t.p = [sp.x, hAt(sp.x, sp.z), sp.z]; t.yaw = sp.yaw; t.age = 0; t.run = undefined;
    puff(add(t.p, [0, .3, 0]), 16, 2.2, 2.6); emit('place', t.p); save();
  }
  function remove(t) {
    T.items.splice(T.items.indexOf(t), 1); t.melt = 0.5; melting.push(t);
    puff(add(t.p, [0, .6, 0]), 20, 2, 3);
    for (const g of G.guests) if (g.state === 'toy' && g.toy && g.toy.t === t) leaveToy(g);
  }
  // where a toy of this kind goes for a tap at x, z: {x, z, yaw}, snapped to a run for the ones that go with one
  // (rope, ramp, snow gun), or {why} (a toast) if not there; skip: a toy being moved (its own rope doesn't count)
  const FREE_YAW = new Set(['snowman', 'cocoa', 'bonfire', 'speaker']);
  function spotAt(kind, x, z, yaw = G.iso.yaw, skip = null) {
    // fireworks go off anywhere; the toys that stay need open snow
    if (kind !== 'fireworks' && kind !== 'rope' && !okGround(x, z)) return { why: tr('🙅 Not there. Try the snow!') };
    if (kind === 'rope') {
      // across a run, from edge to edge
      const r = nearRun(x, z, 4);
      if (!r) return { why: tr('🚧 Put the rope across a run!') };
      if (T.items.some((o) => o !== skip && !o.ghost && o.kind === 'rope' && ropeRun(o) === r.P)) return { why: tr('🚧 {run} is closed already', { run: tr(r.P.name) }) };
      return { x: r.c[0], z: r.c[1], yaw: Math.atan2(r.dir[0], r.dir[1]), run: r.P };
    }
    if (kind === 'cannon') {
      // beside a run, blowing snow down it
      const r = nearRun(x, z, 8);
      if (r) { const n = [-r.dir[1], r.dir[0]], sd = (x - r.c[0]) * n[0] + (z - r.c[1]) * n[1] >= 0 ? 1 : -1, ex = r.P.w + 1.2; if (Math.abs((x - r.c[0]) * n[0] + (z - r.c[1]) * n[1]) < ex) { x = r.c[0] + n[0] * sd * ex; z = r.c[1] + n[1] * sd * ex; } yaw = Math.atan2(r.dir[0] - n[0] * sd * .5, r.dir[1] - n[1] * sd * .5); }
      else yaw = downhill(x, z);
    }
    if (kind === 'ramp') {
      // a ramp near a run sits on it, pointing down it, so the skiers find it
      const r = nearRun(x, z, 6);
      if (r) {
        const n = [-r.dir[1], r.dir[0]], lat = clamp((x - r.c[0]) * n[0] + (z - r.c[1]) * n[1], -r.P.w * 0.5, r.P.w * 0.5);
        x = r.c[0] + n[0] * lat; z = r.c[1] + n[1] * lat; yaw = Math.atan2(r.dir[0], r.dir[1]);
      } else yaw = downhill(x, z);
    }
    return { x, z, yaw };
  }
  function placeAt(kind, sx, sy) {
    const p = groundAt(sx, sy);
    if (!p) return false;
    const sp = spotAt(kind, p[0], p[2]);
    if (sp.why) { toast(sp.why); return false; }
    const { x, z, yaw } = sp;
    if (kind === 'rope') toast(tr('🚧 {run} is closed', { run: tr(sp.run.name) }));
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
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(T.items.filter((t) => t.kind !== 'fireworks' && !t.perm).map((t) => ({ k: t.kind, x: +t.p[0].toFixed(2), z: +t.p[2].toFixed(2), y: +t.yaw.toFixed(3), c: JACK.indexOf(t.col) })))); } catch { /* no storage */ }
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
    for (const t of T.items) if (t.kind !== 'fireworks' && !t.perm && !next.includes(t)) { if (!first) { puff(add(t.p, [0, .6, 0]), 20, 2, 3); t.melt = 0.5; melting.push(t); } for (const g of G.guests) if (g.state === 'toy' && g.toy && g.toy.t === t) leaveToy(g); }
    for (const t of next) if (t.fresh) { t.fresh = false; puff(add(t.p, [0, .3, 0]), 16, 2.2, 2.6); }
    T.items = [...next, ...T.items.filter((t) => t.kind === 'fireworks' || t.perm)];
    T.synced = true;
  }

  // ---------- guests and the toys ----------
  // where guest number j stands: in rows in front of the cocoa stand, in a ring round the fire or the speaker
  function slotOf(t, j) {
    if (t.kind === 'carousel') return carouselAt(t, j, G.t);
    if (t.kind === 'cocoa' || t.kind === 'hotdog' || t.kind === 'waffle') { const f = fwdOf(t.yaw), r = [f[2], 0, -f[0]]; return add(t.p, add(scl(f, 1.9 + Math.floor(j / 3) * 0.9), scl(r, (j % 3 - 1) * 0.9))); }
    if (t.kind === 'rink') return rinkAt(t, j, G.t);
    if (t.kind === 'slide') { const p = local(t, add(SLIDE.foot, [0, 0, -.6 - j * .5])); return [p[0], hAt(p[0], p[2]), p[2]]; }
    if (t.kind === 'tower') { const a = t.yaw + j * 1.26, x = t.p[0] + Math.sin(a) * 1.9, z = t.p[2] + Math.cos(a) * 1.9; return [x, hAt(x, z), z]; }
    if (t.kind === 'balloon') { const a = t.yaw + j * 2.1, b = balloonAt(t); return [t.p[0] + Math.sin(a) * .45, t.p[1] + b.y + .3, t.p[2] + Math.cos(a) * .45]; }
    if (t.kind === 'stage') { const a = t.yaw + (j / 9 - .5) * 2.2, r = 4.4 + (j % 2) * 1.1, x = t.p[0] + Math.sin(a) * r, z = t.p[2] + Math.cos(a) * r; return [x, hAt(x, z), z]; }
    const n = STAY[t.kind].n, a = t.yaw + (j + 0.5) / n * Math.PI * 2, r = t.kind === 'bonfire' ? 2.0 : 2.8;
    const x = t.p[0] + Math.sin(a) * r, z = t.p[2] + Math.cos(a) * r; return [x, hAt(x, z), z];
  }
  // a skater on the rink: round and round the ice, each a sixth of the way apart
  // a rider on the carousel: standing on the turning floor between two horses, holding the pole
  function carouselAt(t, j, time) { const a = time * 0.6 + (j + 0.5) * Math.PI / 3; return [t.p[0] + Math.sin(a) * 1.9, t.p[1] + 0.32, t.p[2] + Math.cos(a) * 1.9]; }
  function rinkAt(t, j, time) { const a = time * 0.45 + j * 1.05; const x = t.p[0] + Math.cos(a) * 2.3, z = t.p[2] + Math.sin(a) * 1.75; return [x, hAt(x, z), z]; }
  function leaveToy(g) { const o = g.toy, stayed = o && o.phase === 'drink'; g.toy = null; g.arms = null; g.goal = null; g.jy = 0; if (stayed) feel(g, STAY[o.t.kind] ? STAY[o.t.kind].e : '😊'); if (g.grp && g.grp.meet) { g.state = 'regroup'; g.at = false; return; } joinQueue(g, nextLift(g.pos)); }   // (a child off the slide: back to the family waiting by the lift)
  // a guest goes to stand t for a cup, in the first free place in front of it (at most six at a time)
  function visit(g, t) {
    const S = STAY[t.kind], at = G.guests.filter((o) => o.state === 'toy' && o.toy && o.toy.t === t);
    if (!S || at.length >= S.n || (t.kind === 'balloon' && !balloonAt(t).board)) return false;
    const used = new Set(at.map((o) => o.toy.slot));
    let slot = 0; while (used.has(slot)) slot++;
    unqueue(g); g.state = 'toy'; g.toy = { t, phase: 'walk', slot, timer: S.t[0] + rnd() * (S.t[1] - S.t[0]) };
    return true;
  }
  // a guest at the bottom of a run who wants something: the nearest toy for it within reach (game.js afterRun):
  // cold, a fire or a cup of cocoa; hungry, cocoa
  function visitNear(g, maxD, need = 'cold') {
    const kinds = need === 'cold' ? ['bonfire', 'cocoa'] : ['hotdog', 'waffle', 'cocoa'];
    const near = T.items.filter((t) => kinds.includes(t.kind) && flat(g.pos, t.p) < maxD).sort((a, b) => flat(g.pos, a.p) - flat(g.pos, b.p));
    return near.some((t) => visit(g, t));
  }
  function guests(dt) {
    const snowmen = T.items.filter((t) => t.kind === 'snowman'), ramps = T.items.filter((t) => t.kind === 'ramp'), speakers = T.items.filter((t) => (t.kind === 'speaker' || t.kind === 'stage') && !t.ghost && !t.hide);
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
      if (!(g.waveT > 0) && G.t > (g.waveCd || 0) && ['ski', 'toQueue', 'queue', 'toLodge', 'toPiste', 'regroup', 'tag'].includes(g.state)) {
        for (const t of snowmen) if (!t.ghost && !t.hide && flat(g.pos, t.p) < 5) { g.waveT = 2; g.waveCd = G.t + 25; t.waveT = 2; break; }
      }
      // at a cocoa stand, a fire or the music
      let dancing = false;
      if (g.state === 'toy' && g.toy) {
        const o = g.toy, k = o.t.kind;
        if (!T.items.includes(o.t)) { leaveToy(g); continue; }
        if (o.phase === 'walk') {
          if (k === 'balloon' && !balloonAt(o.t).board) { leaveToy(g); continue; }   // (missed it: it took off)
          if (stepTo(g, k === 'balloon' ? [o.t.p[0], 0, o.t.p[2]] : slotOf(o.t, o.slot), 2.4, dt) || (k === 'balloon' && flat(g.pos, o.t.p) < 1.2)) { o.phase = 'drink'; o.c = 0; }
        }
        else {
          const N = needsOf(g);
          o.c = (o.c || 0) + dt;
          if (k === 'slide') {
            // up the ladder, sit at the top, whizz down, walk round to the ladder again
            const S = SLIDE, L = S.climb + S.sit + S.down + S.back, c = o.c % L;
            if (c < S.climb) { g.pos = local(o.t, vmix(S.foot, S.top, c / S.climb)); g.pos[1] = Math.max(g.pos[1], hAt(g.pos[0], g.pos[2])); g.yaw = o.t.yaw; o.ride = 0; }
            else if (c < S.climb + S.sit) { g.pos = local(o.t, add(S.top, [.3, 0, .2])); g.yaw = o.t.yaw + .6; o.ride = 1; }
            else if (c < S.climb + S.sit + S.down) { const u = (c - S.climb - S.sit) / S.down, q = vmix(add(S.top, [.3, 0, .2]), S.end, u); q[1] = mix(S.top[1], S.end[1], 1 - (1 - u) * (1 - u)) ; q[0] += Math.sin(u * Math.PI) * .4; g.pos = local(o.t, q); g.yaw = o.t.yaw + .6; o.ride = 2; if (u > .9 && !o.wh) { o.wh = true; feel(g, '😆'); } }
            else { o.wh = false; const p = local(o.t, SLIDE.foot); p[1] = hAt(p[0], p[2]); if (stepTo(g, p, 2.2, dt)) o.c = Math.ceil(o.c / L) * L; o.ride = 0; }
            N.tired = Math.min(1, N.tired + dt * 0.002);
          } else if (k === 'tower') {
            // round and round the stairs up to the top, a look out over the resort, and down again
            const a0 = o.t.yaw + o.slot * 1.26, up = 3, top = 5.6, rem = o.timer;
            if (o.c < up || rem < up) { const u = o.c < up ? o.c / up : Math.max(0, rem / up), a = a0 + u * Math.PI * 2; g.pos = [o.t.p[0] + Math.sin(a) * 1.5, o.t.p[1] + u * top, o.t.p[2] + Math.cos(a) * 1.5]; g.yaw = a + Math.PI / 2; }
            else { const a = a0 + Math.PI * 2; g.pos = [o.t.p[0] + Math.sin(a) * .75, o.t.p[1] + top, o.t.p[2] + Math.cos(a) * .75]; g.yaw = angLerp(g.yaw, a + Math.sin(G.t * .3 + o.slot) * .8, Math.min(1, dt * 2)); }
            N.tired = Math.max(0, N.tired - dt * 0.01);
          } else if (k === 'balloon') {
            // in the basket, all the way up and down; off when it lands
            const b = balloonAt(o.t), a = o.t.yaw + o.slot * 2.1;
            g.pos = [o.t.p[0] + Math.sin(a) * .45, o.t.p[1] + b.y + .3, o.t.p[2] + Math.cos(a) * .45]; g.yaw = a; g.jy = 0;
            if (b.y > 1) o.flown = true;
            if (o.flown && b.y <= 0.01 && !b.board) { g.pos[1] = hAt(g.pos[0], g.pos[2]); leaveToy(g); continue; }
          } else if (k === 'carousel') {
            // round and round, facing the way it turns, bobbing a little; it cheers them up
            const a = G.t * 0.6 + (o.slot + 0.5) * Math.PI / 3; g.pos = carouselAt(o.t, o.slot, G.t); g.yaw = a + Math.PI / 2; g.jy = Math.abs(Math.sin(G.t * 2 + o.slot)) * 0.08;
            N.tired = Math.max(0, N.tired - dt * 0.01);
          } else if (k === 'rink') {
            // skating: round the ice, leaning into it; warm work, and tiring
            const a = G.t * 0.45 + o.slot * 1.05; g.pos = rinkAt(o.t, o.slot, G.t); g.yaw = Math.atan2(-Math.sin(a) * 2.3, Math.cos(a) * 1.75);
            N.cold = Math.max(0, N.cold - dt * 0.05); N.tired = Math.min(1, N.tired + dt * 0.006);
          } else {
          g.yaw = angLerp(g.yaw, k === 'cocoa' || k === 'hotdog' || k === 'waffle' ? o.t.yaw + Math.PI : Math.atan2(o.t.p[0] - g.pos[0], o.t.p[2] - g.pos[2]), Math.min(1, dt * 4));
          // a hot cup: warm again, less hungry, a little rest; the fire: warm; dancing: warm, a bit tired, happy
          if (k === 'hotdog' || k === 'waffle') { N.hungry = Math.max(0, N.hungry - dt * 0.14); N.cold = Math.max(0, N.cold - dt * 0.03); }
          else if (k === 'cocoa') { N.cold = Math.max(0, N.cold - dt * 0.12); N.hungry = Math.max(0, N.hungry - dt * 0.06); N.tired = Math.max(0, N.tired - dt * 0.02); }
          else if (k === 'bonfire') { N.cold = Math.max(0, N.cold - dt * 0.15); N.tired = Math.max(0, N.tired - dt * 0.02); }
          else { N.cold = Math.max(0, N.cold - dt * 0.04); N.tired = Math.min(1, N.tired + dt * 0.004); dancing = true; }
          }
          if ((o.timer -= dt) <= 0) leaveToy(g);
        }
      }
      // standing near the music: a dance, right there in the queue
      if (!dancing && speakers.length && ['queue', 'toQueue', 'toPiste', 'toLodge', 'ski', 'platform'].includes(g.state)) for (const t of speakers) if (flat(g.pos, t.p) < (g.state === 'ski' ? 8 : 14)) { dancing = true; break; }
      if (dancing && g.state !== 'ski') g.jy = Math.abs(Math.sin(G.t * 6 + g.id)) * 0.18; else if (g.dance && !(g.jt > 0)) g.jy = 0;
      g.dance = dancing;
      // what the arms are doing
      if (g.cheerT > 0) { g.cheerT -= dt; const w = Math.sin(G.t * 9 + g.id) * 0.25; g.arms = [[-2.8 + w, 0.35], [-2.8 - w, 0.35]]; }
      else if (g.waveT > 0) { g.waveT -= dt; g.arms = [[-0.4, 0.15], [-2.7 + Math.sin(G.t * 10) * 0.5, 0.35]]; }
      else if (g.dance) { const w = Math.sin(G.t * 6 + g.id); g.arms = [[-2.6 + w * .5, .4 + w * .2], [-2.6 - w * .5, .4 - w * .2]]; }
      else if (g.state === 'toy' && g.toy && g.toy.phase === 'drink' && g.toy.t.kind === 'slide') g.arms = g.toy.ride === 2 ? [[-2.9, .4], [-2.9, .4]] : g.toy.ride === 1 ? [[-1, .3], [-1, .3]] : [[-2.4 + Math.sin(G.t * 8) * .4, .1], [-2.4 - Math.sin(G.t * 8) * .4, .1]];   // (whee! / holding on / climbing)
      else if (g.state === 'toy' && g.toy && g.toy.phase === 'drink' && g.toy.t.kind === 'tower') g.arms = g.toy.c > 3 && g.toy.timer > 3 ? [[-.3, .15], [-1.6, .2]] : null;   // (pointing out over the view)
      else if (g.state === 'toy' && g.toy && g.toy.phase === 'drink' && g.toy.t.kind === 'balloon') g.arms = balloonAt(g.toy.t).y > 2 ? [[-.4, .15], [-2.7 + Math.sin(G.t * 6 + g.id) * .5, .35]] : [[-1.2, .3], [-1.2, .3]];   // (waving from up there)
      else if (g.state === 'toy' && g.toy && g.toy.phase === 'drink' && g.toy.t.kind === 'bonfire') g.arms = [[-1.4, .25], [-1.4, .25]];   // (hands to the fire)
      else if (g.state === 'toy' && g.toy && g.toy.phase === 'drink' && g.toy.t.kind === 'carousel') g.arms = [[-2.9, 0.1], [-1.2 + Math.sin(G.t * 4 + g.id) * 0.4, 0.5]];   // (one hand on the pole, one waving)
      else if (g.state === 'toy' && g.toy && g.toy.phase === 'drink' && g.toy.t.kind === 'rink') { const w = Math.sin(G.t * 3 + g.id) * 0.2; g.arms = [[-0.3 + w, 0.9], [-0.3 - w, 0.9]]; }   // (arms out, skating)
      else if (g.state === 'toy' && g.toy && g.toy.phase === 'drink') g.arms = [[-1.5 + Math.max(0, Math.sin(G.t * 1.5 + g.id)) * 0.5, 0.1], [0.05, 0.08]];
      else if (g.state !== 'hidden') g.arms = null;   // (a hiding guest peeks out: missions.js)
    }
    // the cocoa stands, the fires and the music call skiers over now and then: the cold and hungry first (to a
    // fire, the cold; after dark, anyone nearby), from further away; else anyone skiing by
    for (const t of T.items) {
      if (!STAY[t.kind] || (t.callT = (t.callT || 2) - dt) > 0) continue;
      t.callT = (t.kind === 'speaker' || t.kind === 'stage' ? 3.5 : t.kind === 'balloon' ? 0.8 : 2.5) + rnd() * 2;
      // (the rink: anyone walking by in the village too)
      if (t.kind === 'balloon' && !balloonAt(t).board) continue;
      const walk = ['rink', 'carousel', 'stage', 'tower', 'balloon', 'slide'].includes(t.kind);
      const free = (g) => !g.ctrl && !g.remote && !g.hiding && !g.lostNext && !t.hide && !t.ghost && (t.kind !== 'slide' || g.kid) &&
        (g.state === 'ski' || (walk && g.state === 'toQueue' && !G.night) || (t.kind === 'slide' && g.state === 'regroup' && g.at));
      const wants = (g) => t.kind === 'cocoa' ? needsOf(g).cold > 0.45 || needsOf(g).hungry > 0.45 : t.kind === 'hotdog' || t.kind === 'waffle' ? needsOf(g).hungry > 0.45 : t.kind === 'bonfire' ? needsOf(g).cold > 0.4 : false;
      const needy = G.guests.filter((g) => free(g) && flat(g.pos, t.p) < 40 && wants(g));
      // (the balloon: only those who can walk there before it goes)
      const reach = t.kind === 'balloon' ? Math.min(40, (BALLOON.board - 1 - balloonAt(t).k) * 2.2) : walk ? 40 : t.kind === 'bonfire' && G.night ? 30 : 22;
      const pool = needy.length ? needy : G.guests.filter((g) => free(g) && flat(g.pos, t.p) < reach);
      const g = pool[Math.floor(rnd() * pool.length)];
      if (!g) continue;
      if (visit(g, t) && needy.length) g.goal = t.kind === 'hotdog' || t.kind === 'waffle' ? 'hungry' : t.kind === 'bonfire' || needsOf(g).cold > needsOf(g).hungry ? 'cold' : 'hungry';
    }
    steer(dt);
  }

  // ---------- what the steering toys do ----------
  let musicT = 0, bar = 0;
  const nearCam = (p, r) => flat(p, G.iso.target) < r || (G.sel && G.mode === 'fps' && flat(p, G.sel.pos) < r);
  // the run cells a snow gun's spray lands on: 4 to 15 m in front of it (worked out once)
  function sprayCells(t) {
    if (t.cells) return t.cells;
    t.cells = [];
    const f = fwdOf(t.yaw);
    for (const P of G.paths) {
      if (P.off || !P.cc) continue;
      P.cc.forEach((c, i) => { const d = [c.p[0] - t.p[0], c.p[2] - t.p[2]], along = d[0] * f[0] + d[1] * f[2], side = Math.abs(d[0] * f[2] - d[1] * f[0]); if (along > 3 && along < 16 && side < 5) t.cells.push([P, i]); });
    }
    return t.cells;
  }
  function steer(dt) {
    let music = null;
    for (const t of T.items) {
      // a rope: nobody picks that run (game.js pickPath) while it is up
      if (t.kind === 'rope') { const P = ropeRun(t); if (P) { P.closed = G.t + 1; P.roped = G.t + 1; } }
      // a snow gun: fresh snow piling up on the run in front of it, and a plume to show it
      else if (t.kind === 'cannon') {
        for (const [P, i] of sprayCells(t)) { if (P.pw) P.pw[i] = Math.min(1, P.pw[i] + dt * 0.03); }
        if (nearCam(t.p, 60)) {
          const f = fwdOf(t.yaw), m = add(t.p, add(scl(f, 1.1), [0, 2.75, 0]));
          for (let k = 0; k < 3; k++) spawn(m, [f[0] * (7 + rnd() * 3) + (rnd() - .5) * 2, 2.5 + rnd() * 2, f[2] * (7 + rnd() * 3) + (rnd() - .5) * 2], 1.4 + rnd() * .6, .1 + rnd() * .08, C.white, .3, 5, 1.2);
        }
      }
      // a fire: sparks going up
      else if (t.kind === 'bonfire' && nearCam(t.p, 40) && rnd() < dt * 8) spawn(add(t.p, [(rnd() - .5) * .4, .9, (rnd() - .5) * .4]), [(rnd() - .5) * .6, 2 + rnd() * 1.5, (rnd() - .5) * .6], .8 + rnd() * .6, .07, FLAME[1 + Math.floor(rnd() * 2)], 2.5, -0.4, 1);
      else if ((t.kind === 'speaker' || (t.kind === 'stage' && !t.ghost && !t.hide)) && nearCam(t.p, 26) && (!music || flat(t.p, G.iso.target) < flat(music.p, G.iso.target))) music = t;
    }
    // the music: a bar at a time, from the speaker nearest the camera
    if (music && (musicT -= dt) <= 0) { musicT = 2.4; emit('music', Object.assign([...music.p], { bar: bar++ })); }
    if (!music) musicT = 0;
  }
  // the fires light the snow round them after dark (game.js pickLamps): [x, y, z, reach, distance²]
  function lights(cand, d2) {
    if (!G.night) return;
    for (const t of T.items) if (t.kind === 'rink') { const d = d2(t.p); if (d < 4900) cand.push([t.p[0], t.p[1] + 2.6, t.p[2], 7.5, d]); }
    for (const t of T.items) if ((t.kind === 'xmas' || t.kind === 'carousel' || t.kind === 'wheel') && !t.hide) { const d = d2(t.p); if (d < 4900) cand.push([t.p[0], t.p[1] + 2.5, t.p[2], t.kind === 'wheel' ? 8 : 6, d]); }
    for (const t of T.items) if (t.hide || t.ghost) continue; else if (t.kind === 'lantern' || t.kind === 'stage' || t.kind === 'tower') { const d = d2(t.p); if (d < 4900) cand.push([t.p[0], t.p[1] + (t.kind === 'tower' ? 6.6 : 2.3), t.p[2], t.kind === 'lantern' ? 5 : 7, d]); }
      else if (t.kind === 'balloon' && balloonAt(t).burn) { const b = balloonAt(t), d = d2(t.p); if (d < 4900) cand.push([t.p[0], t.p[1] + b.y + 2, t.p[2], 7, d]); }
    for (const t of T.items) if (t.kind === 'bonfire' && !t.hide) { const d = d2(t.p); if (d < 4900) cand.push([t.p[0], t.p[1] + 1.2, t.p[2], 6.5 + Math.sin(G.t * 9 + t.p[0]) * .4 + Math.sin(G.t * 23) * .3, d - 25]); }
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
        if (P.air > 0.8) WISHES.note('jump'), give(1, tr(P.air > 1.5 ? 'Super jump!' : 'Nice jump!'), g.pos);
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
    // the sauna's chimney smokes
    for (const t of T.items) if (t.kind === 'sauna' && !t.hide && (t.smokeT = (t.smokeT || 0) - dt) <= 0) { t.smokeT = 0.35 + rnd() * 0.3; spawn(new Grp(t.p, rY(t.yaw)).at([0.9, 3.9, -0.5]), [(rnd() - .5) * .3, 0.9, (rnd() - .5) * .3], 2.6, 0.32, STONE, 0.05, -0.25, 0.5); }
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
    const k = sizeOf(t) * (t.big || 1), w = Math.sin(G.t * 16) * t.wob * 0.18;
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
  // ---------- built with stars (build.js): a hot-dog stand, an igloo café, the ice rink, the terrain park's arch ----------
  const BUN = hex('#E0A458'), SAUSAGE = hex('#C2410C'), MUSTARD = hex('#FACC15'), ICEB = hex('#E8F1FA'), BOARD = hex('#1D4ED8');
  function drawHotdog(t) {
    const k = sizeOf(t), g = new Grp(t.p, rY(t.yaw)), S = (v) => v.map((x) => x * k);
    g.box(S([0, .5, 0]), S([2.4, 1, 1.2]), C.red, MAT(.7));
    g.box(S([0, 1.04, .05]), S([2.5, .08, 1.3]), C.white, MAT(.5));
    g.box(S([0, .55, .61]), S([1.8, .5, .02]), C.yellow, MAT(.5));
    for (const sx of [-1, 1]) g.box(S([sx * 1.1, 1.6, -.5]), S([.12, 1.1, .12]), C.white, MAT(.6));
    for (let i = 0; i < 5; i++) g.box(S([-1.0 + i * .5, 2.18, .05]), S([.5, .12, 1.7]), i % 2 ? C.white : C.yellow, MAT(.5), rX(-.18));
    // the big hot dog on the roof
    g.box(S([0, 2.62, 0]), S([1.5, .34, .5]), BUN, MAT(.5)); g.box(S([0, 2.82, 0]), S([1.8, .24, .26]), SAUSAGE, MAT(.75));
    for (let i = 0; i < 5; i++) g.box(S([-.6 + i * .3, 2.96, 0]), S([.16, .04, .1]), MUSTARD, MAT(.6), rY(i % 2 ? .5 : -.5));
    for (const sx of [-.7, -.3, .6]) { g.box(S([sx, 1.14, .3]), S([.28, .07, .1]), BUN, MAT(.5)); g.box(S([sx, 1.18, .3]), S([.32, .05, .05]), SAUSAGE, MAT(.7)); }
    const wave = Math.sin(G.t * 2) > .7 ? Math.sin(G.t * 10) * .5 : 0;
    figure(g.at(S([0, 0, -.3])), t.yaw, { scale: k, jacket: C.white, head: 'beanie', beanie: C.red, skin: SKIN[3], pants: C.black, arms: [[-.6, .1], [-2.4 + wave, .3]] });
  }
  function drawIgloo(t) {
    const k = sizeOf(t), g = new Grp(t.p, rY(t.yaw)), S = (v) => v.map((x) => x * k), M = MAT(.25);
    // rings of snow blocks, smaller each row, and a tunnel to the door with a warm glow inside
    for (let r = 0; r < 5; r++) {
      const y = .25 + r * .42, rad = 2.2 * Math.cos(r / 5 * Math.PI / 2) + .15, n = Math.max(6, Math.round(rad * 5));
      for (let i = 0; i < n; i++) { const a = (i + (r % 2) * .5) / n * Math.PI * 2; if (r < 2 && Math.abs(((a + Math.PI) % (Math.PI * 2)) - Math.PI) < .35) continue; g.box(S([Math.sin(a) * rad, y, Math.cos(a) * rad]), S([rad * 6.28 / n * .96, .4, .45]), r % 2 ? ICEB : C.white, M, rY(a)); }
    }
    g.sph(S([0, 2.25, 0]), S([.7, .3, .7]), C.white, M);
    for (const sx of [-1, 1]) g.box(S([sx * .55, .45, 2.5]), S([.3, .9, 1.0]), C.white, M);
    g.box(S([0, 1.0, 2.5]), S([1.4, .3, 1.0]), ICEB, M);
    g.box(S([0, .45, 2.05]), S([.8, .8, .05]), C.warm, MAT(.6, 1.6), I3, false);
    g.box(S([0, 1.5, 2.95]), S([1.2, .32, .06]), C.wood, MAT(.5));
    g.cyl(S([0, 1.5, 3.0]), S([.2, .04, .2]), C.warm, MAT(.6, 1.2), rX(Math.PI / 2));
  }
  function drawRink(t) {
    const k = sizeOf(t), y = t.p[1], x0 = t.p[0] - 3.2, x1 = t.p[0] + 3.2, z0 = t.p[2] - 2.75, z1 = t.p[2] + 2.75, h = .45 * k, M = MAT(.6);
    // the boards round the ice, with a gap to walk in; lamp posts at the corners; flags
    for (const z of [z0, z1]) W.box([t.p[0], y + h / 2, z], [x1 - x0, h, .12], C.white, M);
    for (const z of [z0, z1]) W.box([t.p[0], y + h - .04, z], [x1 - x0 + .1, .08, .16], BOARD, M);
    W.box([x0, y + h / 2, t.p[2]], [.12, h, z1 - z0], C.white, M); W.box([x0, y + h - .04, t.p[2]], [.16, .08, z1 - z0], BOARD, M);
    for (const [a, b] of [[z0, t.p[2] - .8], [t.p[2] + .8, z1]]) { W.box([x1, y + h / 2, (a + b) / 2], [.12, h, b - a], C.white, M); W.box([x1, y + h - .04, (a + b) / 2], [.16, .08, b - a], BOARD, M); }
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) {
      W.cyl([x, y + 1.4 * k, z], [.08, 2.8 * k, .08], C.dgrey, MAT(.8));
      W.sph([x, y + 2.85 * k, z], [.3, .3, .3], C.warm, MAT(.6, G.night ? 3 : .4), I3, false);
      for (let i = 0; i < 3; i++) W.box([x + (t.p[0] - x) * .08 * (i + 1), y + 2.4 * k - i * .12, z + (t.p[2] - z) * .08 * (i + 1)], [.25, .2, .03], [C.red, C.yellow, C.azure][i], MAT(.6), rY(Math.atan2(t.p[0] - x, t.p[2] - z)), false);
    }
  }
  function drawArch(t) {
    const k = sizeOf(t), g = new Grp(t.p, rY(t.yaw)), S = (v) => v.map((x) => x * k), w = t.w || 6;
    for (const sx of [-1, 1]) { g.box(S([sx * w / 2, 1.6, 0]), S([.35, 3.2, .35]), C.dgrey, MAT(.8)); g.box(S([sx * w / 2, 3.25, 0]), S([.5, .1, .5]), C.orange, MAT(.8)); }
    g.box(S([0, 3.0, 0]), S([w + .4, .6, .2]), C.black, MAT(.7));
    for (let i = 0; i < 8; i++) g.box(S([-w / 2 + (i + .5) * w / 8, 3.0, .12]), S([w / 8 * .7, .34, .04]), [C.orange, C.yellow, C.azure, C.green][i % 4], MAT(.7, .4));
    for (const sx of [-1, 1]) g.box(S([sx * (w / 2 + .45), 3.6, 0]), S([.5, .35, .04]), sx < 0 ? C.red : C.blue, MAT(.6, .3), rZ(sx * .1));
  }
  // ---------- more to build: a Christmas tree, a snow castle, a waffle stand, a sauna, a carousel, a Ferris wheel ----------
  const BIG = new Set(['rink', 'igloo', 'castle', 'sauna', 'carousel', 'wheel', 'xmas', 'slide', 'stage', 'tower', 'balloon']);
  const WAF = hex('#E9B44C'), WAFD = hex('#C98A2B'), CREAM = hex('#FFF4E0'), JAM = hex('#D7263D'), HORSE = [hex('#F6F6F4'), hex('#8B5A2B'), hex('#1B1F24')];
  function drawXmas(t) {
    const k = sizeOf(t), g = new Grp(t.p, rY(t.yaw)), S = (v) => v.map((x) => x * k), glow = G.night ? 2.4 : 0.6;
    g.cyl(S([0, .4, 0]), S([.45, .8, .45]), C.trunk, MAT(.4));
    for (const [y, w, h] of [[1.3, 3.2, 1.6], [2.35, 2.6, 1.3], [3.25, 2.0, 1.1], [4.05, 1.3, .9]]) g.cone(S([0, y, 0]), S([w, h, w]), C.pine, MAT(.5));
    // baubles in rings round it, a gold star on top, presents underneath
    for (let i = 0; i < 18; i++) { const lv = i % 4, y = [0.85, 1.9, 2.85, 3.7][lv] + ((i * 7) % 3) * .12, r = [1.35, 1.05, .78, .5][lv], a = i * 2.4; g.sph(S([Math.sin(a) * r, y, Math.cos(a) * r]), S([.2, .2, .2]), SPARK[i % SPARK.length], MAT(.6, glow), I3, false); }
    g.box(S([0, 4.85, 0]), S([.55, .55, .14]), C.yellow, MAT(.8, G.night ? 3 : 1.2), rZ(Math.PI / 4), false);
    for (const [x, z, c] of [[-.9, .7, C.red], [.8, .6, C.blue], [.1, 1.15, C.green]]) { g.box(S([x, .22, z]), S([.5, .44, .5]), c, MAT(.5)); g.box(S([x, .23, z]), S([.52, .46, .1]), C.yellow, MAT(.5)); }
  }
  function drawCastle(t) {
    const k = sizeOf(t), g = new Grp(t.p, rY(t.yaw)), S = (v) => v.map((x) => x * k), M = MAT(.25), FL = [C.red, C.blue, C.yellow, C.green];
    // four round towers with battlements and flags, walls between them, a gate at the front
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], i) => {
      g.cyl(S([sx * 2, 1.1, sz * 2]), S([1.1, 2.2, 1.1]), C.white, M);
      for (let j = 0; j < 6; j++) { const a = j / 6 * Math.PI * 2; g.box(S([sx * 2 + Math.sin(a) * .45, 2.35, sz * 2 + Math.cos(a) * .45]), S([.28, .3, .28]), ICEB, M, rY(a)); }
      g.cyl(S([sx * 2, 2.9, sz * 2]), S([.05, 1.0, .05]), C.dgrey, MAT(.8));
      g.box(S([sx * 2 + .22, 3.22, sz * 2]), S([.42, .26, .03]), FL[i], MAT(.6, .2), rZ(Math.sin(G.t * 3 + i) * .15));
    });
    for (const [cx, cz, w, d] of [[0, -2, 3, .5], [-2, 0, .5, 3], [2, 0, .5, 3]]) {
      g.box(S([cx, .75, cz]), S([w, 1.5, d]), ICEB, M);
      for (let j = 0; j < 4; j++) { const u = (j - 1.5) / 1.5; g.box(S([cx + (w > 1 ? u * w * .4 : 0), 1.65, cz + (d > 1 ? u * d * .4 : 0)]), S([.34, .3, .34]), C.white, M); }
    }
    for (const sx of [-1, 1]) g.box(S([sx * 1.05, .75, 2]), S([.9, 1.5, .5]), ICEB, M);
    g.box(S([0, 1.35, 2]), S([1.2, .3, .5]), C.white, M); g.box(S([0, .55, 2.0]), S([1.2, 1.1, .3]), C.dgrey, MAT(.2));
  }
  function drawWaffle(t) {
    const k = sizeOf(t), g = new Grp(t.p, rY(t.yaw)), S = (v) => v.map((x) => x * k);
    g.box(S([0, .5, 0]), S([2.4, 1, 1.2]), C.wood2, MAT(.5)); g.box(S([0, 1.04, .05]), S([2.5, .08, 1.3]), CREAM, MAT(.5));
    g.box(S([0, .55, .61]), S([1.8, .5, .02]), C.azure, MAT(.5));
    for (const sx of [-1, 1]) g.box(S([sx * 1.1, 1.6, -.5]), S([.12, 1.1, .12]), C.white, MAT(.6));
    for (let i = 0; i < 5; i++) g.box(S([-1.0 + i * .5, 2.18, .05]), S([.5, .12, 1.7]), i % 2 ? C.white : C.azure, MAT(.5), rX(-.18));
    // the big waffle on the roof, with cream and a strawberry
    g.box(S([0, 2.95, 0]), S([1.3, 1.3, .16]), WAF, MAT(.5));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.box(S([-.45 + i * .3, 2.5 + j * .3, .09]), S([.17, .17, .04]), WAFD, MAT(.5));
    g.sph(S([.25, 3.45, .14]), S([.42, .3, .22]), CREAM, MAT(.3)); g.sph(S([.3, 3.62, .2]), S([.17, .17, .17]), JAM, MAT(.7));
    for (const sx of [-.7, -.3, .6]) g.box(S([sx, 1.12, .3]), S([.26, .04, .26]), WAF, MAT(.5));
    figure(g.at(S([0, 0, -.3])), t.yaw, { scale: k, jacket: C.azure, head: 'beanie', beanie: C.white, skin: SKIN[1], pants: C.black, arms: [[-.6, .1], [-1.6, .3]] });
  }
  function drawSauna(t) {
    const k = sizeOf(t), g = new Grp(t.p, rY(t.yaw)), S = (v) => v.map((x) => x * k);
    // log walls (front and back along x, the sides along z, a half log apart at the corners), a snowy roof, a stone
    // chimney, a glowing door and window
    for (let i = 0; i < 6; i++) {
      const y = .2 + i * .36;
      for (const sz of [-1.2, 1.2]) g.cyl(S([0, y, sz]), S([.36, 3.4, .36]), i % 2 ? C.wood : C.wood2, MAT(.4), rZ(Math.PI / 2));
      for (const sx of [-1.6, 1.6]) g.cyl(S([sx, y + .18, 0]), S([.36, 2.6, .36]), i % 2 ? C.wood2 : C.wood, MAT(.4), rX(Math.PI / 2));
    }
    for (const sx of [-1, 1]) { g.box(S([sx * .95, 2.75, 0]), S([2.1, .18, 3.2]), C.roof, MAT(.5), rZ(-sx * .55)); g.box(S([sx * .95, 2.87, 0]), S([2.1, .1, 3.2]), C.white, MAT(.35, 0, 1), rZ(-sx * .55)); }
    g.box(S([.9, 3.3, -.5]), S([.45, 1.1, .45]), STONE, MAT(.3));
    g.box(S([0, .75, 1.39]), S([.8, 1.3, .06]), C.warm, MAT(.6, 1.4), I3, false); g.box(S([0, 1.48, 1.42]), S([1.0, .12, .1]), C.wood, MAT(.5));
    g.box(S([1.0, 1.05, 1.4]), S([.45, .45, .06]), C.warm, MAT(.6, G.night ? 1.6 : .5), I3, false);
    g.box(S([-.9, 1.95, 1.43]), S([1.0, .3, .06]), C.wood2, MAT(.5));
  }
  function drawCarousel(t) {
    const k = sizeOf(t), a0 = G.t * 0.6, g = new Grp(t.p, rY(a0)), S = (v) => v.map((x) => x * k), glow = G.night ? 1.8 : 0.3;
    g.cyl(S([0, .15, 0]), S([5.2, .3, 5.2]), C.cream, MAT(.5)); g.cyl(S([0, .31, 0]), S([5.0, .04, 5.0]), C.red, MAT(.6));
    g.cyl(S([0, 1.6, 0]), S([.5, 2.6, .5]), C.yellow, MAT(.7)); g.cyl(S([0, 2.95, 0]), S([5.4, .3, 5.4]), C.red, MAT(.6));
    // the striped roof, its edge of lights
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.box(S([Math.sin(a) * 2.6, 2.72, Math.cos(a) * 2.6]), S([1.35, .3, .06]), i % 2 ? C.white : C.red, MAT(.6), rY(a)); g.sph(S([Math.sin(a) * 2.72, 2.55, Math.cos(a) * 2.72]), S([.14, .14, .14]), C.warm, MAT(.6, glow), I3, false); }
    g.cone(S([0, 3.75, 0]), S([5.4, 1.3, 5.4]), C.white, MAT(.5)); g.cone(S([0, 3.6, 0]), S([5.1, 1.0, 5.1]), C.red, MAT(.6));
    g.sph(S([0, 4.5, 0]), S([.36, .36, .36]), C.yellow, MAT(.8, glow));
    // six horses on poles, going up and down
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3, bob = Math.sin(G.t * 2 + i * 1.7) * .15, h = new Grp(g.at(S([Math.sin(a) * 1.9, 0, Math.cos(a) * 1.9])), rY(a0 + a + Math.PI / 2)), c = HORSE[i % 3];
      h.cyl(S([0, 1.6, 0]), S([.06, 2.6, .06]), C.yellow, MAT(.9));
      h.box(S([0, .95 + bob, 0]), S([.35, .4, .9]), c, MAT(.5)); h.box(S([0, 1.3 + bob, .45]), S([.25, .45, .3]), c, MAT(.5), rX(-.4));
      for (const [lx, lz] of [[-.12, -.3], [.12, -.3], [-.12, .3], [.12, .3]]) h.box(S([lx, .62 + bob, lz]), S([.09, .4, .09]), c, MAT(.5));
      h.box(S([0, 1.18 + bob, -.05]), S([.38, .08, .4]), [C.red, C.blue, C.green][i % 3], MAT(.6));
    }
  }
  function drawWheel(t) {
    const k = sizeOf(t), g = new Grp(t.p, rY(t.yaw)), S = (v) => v.map((x) => x * k), H = 4.3, R = 3.2, a0 = G.t * 0.25, glow = G.night ? 2 : 0.3;
    for (const sz of [-.7, .7]) for (const sx of [-1, 1]) g.beam(S([sx * 1.8, 0, sz]), S([0, H, sz]), .16 * k, C.dgrey, MAT(.8));
    g.box(S([0, .12, 0]), S([4.6, .24, 2.2]), C.concrete, MAT(.3)); g.cyl(S([0, H, 0]), S([.4, 1.6, .4]), C.metal, MAT(.9), rX(Math.PI / 2));
    // the rim (both sides), spokes, a light on each, and gondolas that hang level as it turns
    for (const sz of [-.45, .45]) for (let i = 0; i < 16; i++) { const a = a0 + i / 16 * Math.PI * 2, b = a0 + (i + 1) / 16 * Math.PI * 2; g.beam(S([Math.sin(a) * R, H + Math.cos(a) * R, sz]), S([Math.sin(b) * R, H + Math.cos(b) * R, sz]), .2 * k, i % 2 ? C.red : C.white, MAT(.7, glow * .3)); }
    for (let i = 0; i < 8; i++) {
      const a = a0 + i / 8 * Math.PI * 2, x = Math.sin(a) * R, y = H + Math.cos(a) * R;
      for (const sz of [-.45, .45]) g.beam(S([0, H, sz]), S([x, y, sz]), .09 * k, C.metal, MAT(.9));
      g.sph(S([x, y, .52]), S([.18, .18, .18]), SPARK[i % SPARK.length], MAT(.6, glow), I3, false);
      g.cyl(S([x, y - .12, 0]), S([.05, .25, .05]), C.metal, MAT(.9)); g.box(S([x, y - .28, 0]), S([.85, .08, .85]), C.white, MAT(.5));
      g.box(S([x, y - .62, 0]), S([.72, .6, .72]), [C.red, C.blue, C.yellow, C.green][i % 4], MAT(.6));
    }
  }
  // ---------- the newer builds ----------
  const PAPER = hex('#FF8A3D'), RUBY = hex('#C81D25'), BRASS = hex('#E0B03B'), WICKER = hex('#B07A3A'), LILAC = hex('#9D7BE0');
  function drawLantern(t) {
    const k = sizeOf(t), g = new Grp(t.p, rY(t.yaw)), S = (v) => v.map((x) => x * k), glow = G.night ? 3.2 : .8;
    g.cyl(S([0, .1, 0]), S([.4, .2, .4]), C.dgrey, MAT(.8)); g.cyl(S([0, 1.1, 0]), S([.09, 2.0, .09]), C.dgrey, MAT(.8));
    g.box(S([.28, 2.05, 0]), S([.6, .07, .07]), C.dgrey, MAT(.8));
    g.box(S([.52, 1.72, 0]), S([.34, .46, .34]), PAPER, MAT(.6, glow), I3, false); g.box(S([.52, 1.98, 0]), S([.4, .07, .4]), RUBY, MAT(.6));
    g.box(S([.52, 1.46, 0]), S([.24, .06, .24]), RUBY, MAT(.6));
  }
  function drawSlide(t) {
    const k = sizeOf(t), g = new Grp(t.p, rY(t.yaw)), S = (v) => v.map((x) => x * k), M = MAT(.7);
    // a little tower: four posts, a floor at the top, a roof, a ladder up the back, and the slide curving down
    for (const [x, z] of [[-1.75, -1.35], [-.85, -1.35], [-1.75, -.45], [-.85, -.45]]) g.box(S([x, 1.35, z]), S([.12, 2.7, .12]), C.yellow, M);
    g.box(S([-1.3, 2.0, -.9]), S([1.05, .1, 1.05]), C.wood, M); g.cone(S([-1.3, 3.0, -.9]), S([1.4, .7, 1.4]), C.red, M);
    for (let i = 0; i < 5; i++) g.box(S([-1.3, .35 + i * .4, -1.48]), S([.7, .06, .08]), C.wood2, M);
    for (let i = 0; i < 10; i++) {
      const u0 = i / 10, u1 = (i + 1) / 10, P0 = vmix(add(SLIDE.top, [.35, -.1, .25]), SLIDE.end, u0), P1 = vmix(add(SLIDE.top, [.35, -.1, .25]), SLIDE.end, u1);
      P0[1] = mix(1.95, .12, 1 - (1 - u0) ** 2); P1[1] = mix(1.95, .12, 1 - (1 - u1) ** 2); P0[0] += Math.sin(u0 * Math.PI) * .4; P1[0] += Math.sin(u1 * Math.PI) * .4;
      // a flat chute with a rail each side
      const A = g.at(S(P0)), B = g.at(S(P1)), bm = beamR(A, B), L = bm.L * 1.04;
      W.box(bm.mid, [.7 * k, .08 * k, L], C.azure, MAT(.9), bm.R);
      for (const sx of [-1, 1]) W.box(add(bm.mid, m3v(bm.R, [sx * .36 * k, .1 * k, 0])), [.07 * k, .24 * k, L], C.blue, MAT(.9), bm.R);
      if (i % 3 === 0) g.box(S([P0[0], P0[1] / 2, P0[2]]), S([.08, P0[1], .08]), C.yellow, M);
    }
  }
  function drawStage(t) {
    const k = sizeOf(t), g = new Grp(t.p, rY(t.yaw)), S = (v) => v.map((x) => x * k), glow = G.night ? 2 : .4;
    // a round bandstand: a floor, six posts, a pointed roof with bunting, and a band of three playing
    g.cyl(S([0, .25, 0]), S([5.2, .5, 5.2]), C.wood2, MAT(.5)); g.cyl(S([0, .52, 0]), S([5.3, .06, 5.3]), C.white, MAT(.5));
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.cyl(S([Math.sin(a) * 2.4, 1.85, Math.cos(a) * 2.4]), S([.14, 2.7, .14]), C.white, MAT(.6)); }
    g.cone(S([0, 3.75, 0]), S([6.0, 1.4, 6.0]), C.red, MAT(.6)); g.sph(S([0, 4.5, 0]), S([.3, .3, .3]), C.yellow, MAT(.8, glow));
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.box(S([Math.sin(a) * 2.8, 3.05, Math.cos(a) * 2.8]), S([.3, .3, .05]), SPARK[i % SPARK.length], MAT(.6, glow * .5), rY(a)); }
    const beat = Math.abs(Math.sin(G.t * 4.2)), band = [[-1.1, .2, C.blue, 'horn'], [0, -.8, C.red, 'drum'], [1.1, .2, C.green, 'guitar']];
    band.forEach(([x, z, col, what], i) => {
      const p = local(t, [x * k, .55 * k, z * k]), bob = (i === 1 ? beat : Math.abs(Math.sin(G.t * 4.2 + i))) * .06;
      const arms = what === 'horn' ? [[-1.55, .15], [-1.45, -.05]] : what === 'drum' ? [[-1.1 + beat * .5, .35], [-1.1 + (1 - beat) * .5, .35]] : [[-1.0, .4], [-.6 + Math.sin(G.t * 8) * .25, .1]];
      figure([p[0], p[1] + bob, p[2]], t.yaw, { jacket: col, pants: C.black, skin: hex('#E8B48A'), head: 'hair', hair: HORSE[1], arms, scale: k });
      const f = fwdOf(t.yaw), r = [f[2], 0, -f[0]];
      if (what === 'horn') W.cone(add(p, add(scl(f, .5 * k), [0, 1.18 * k + bob, 0])), [.16 * k, .45 * k, .16 * k], BRASS, MAT(.95, .3), m3mul(rY(t.yaw), rX(Math.PI / 2)));
      if (what === 'drum') W.cyl(add(p, add(scl(f, .45 * k), [0, .55 * k, 0])), [.55 * k, .4 * k, .55 * k], C.white, MAT(.5));
      if (what === 'guitar') W.box(add(p, add(add(scl(f, .2 * k), scl(r, .05 * k)), [0, .82 * k, 0])), [.38 * k, .28 * k, .08 * k], C.orange, MAT(.6), rY(t.yaw));
    });
  }
  function drawTower(t) {
    const k = sizeOf(t), g = new Grp(t.p, rY(t.yaw)), S = (v) => v.map((x) => x * k), M = MAT(.6), top = 5.6;
    // four legs leaning in, cross braces, stairs winding round, a platform with a rail, a roof, a telescope
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.beam(S([sx * 1.1, 0, sz * 1.1]), S([sx * .7, top, sz * .7]), .18 * k, C.wood, M);
    for (const y of [1.6, 3.4]) for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + Math.PI / 4, b = a + Math.PI / 2, r = 1.1 - y / top * .4; g.beam(S([Math.sin(a) * r * 1.41, y, Math.cos(a) * r * 1.41]), S([Math.sin(b) * r * 1.41, y + .9, Math.cos(b) * r * 1.41]), .08 * k, C.wood2, M); }
    for (let i = 0; i < 24; i++) { const u = i / 24, a = u * Math.PI * 2; g.box(S([Math.sin(a) * 1.5, u * top, Math.cos(a) * 1.5]), S([.7, .07, .32]), C.wood2, M, rY(a + Math.PI / 2)); }
    g.cyl(S([0, top, 0]), S([2.2, .14, 2.2]), C.wood, M);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.box(S([Math.sin(a) * 1.05, top + .45, Math.cos(a) * 1.05]), S([.06, .8, .06]), C.wood2, M); }
    g.cyl(S([0, top + .85, 0]), S([2.15, .06, 2.15]), C.wood2, M);
    for (const [x, z] of [[-.75, -.75], [.75, -.75], [-.75, .75], [.75, .75]]) g.box(S([x, top + 1.1, z]), S([.08, 2.2, .08]), C.wood2, M);
    g.cone(S([0, top + 2.6, 0]), S([2.6, 1, 2.6]), C.green, M); g.sph(S([0, top + 3.15, 0]), S([.22, .22, .22]), C.yellow, MAT(.8, G.night ? 2.5 : .5));
    g.box(S([.6, top + .95, .6]), S([.12, .12, .55]), BRASS, MAT(.95, .2), rY(.8));
  }
  function drawBalloon(t) {
    const k = sizeOf(t), b = balloonAt(t), y = b.y, sway = Math.sin(G.t * .5 + t.p[0]) * .25 * Math.min(1, y / 4);
    const g0 = new Grp(t.p, rY(t.yaw)), S = (v) => v.map((x) => x * k);
    // on the ground: a little platform, a sign post and the tether peg
    g0.cyl(S([0, .06, 0]), S([3.2, .12, 3.2]), C.wood2, MAT(.5)); g0.box(S([2.2, .6, 0]), S([.1, 1.2, .1]), C.wood, MAT(.6)); g0.box(S([2.2, 1.25, 0]), S([.7, .4, .06]), C.white, MAT(.5));
    const g = new Grp(add(t.p, [sway, y, sway * .5]), rY(t.yaw + G.t * .05));
    // the basket, the ropes, the burner, and the envelope in coloured bands
    g.box(S([0, .45, 0]), S([1.5, .9, 1.5]), WICKER, MAT(.4)); g.box(S([0, .92, 0]), S([1.6, .1, 1.6]), C.wood, MAT(.5));
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.beam(S([sx * .7, .95, sz * .7]), S([sx * 1.6, 3.4, sz * 1.6]), .04 * k, C.dgrey, MAT(.8));
    g.box(S([0, 2.1, 0]), S([.45, .35, .45]), C.metal, MAT(.9));
    if (b.burn) { const f = .3 + Math.sin(G.t * 23) * .08; g.cone(S([0, 2.55, 0]), S([f, f * 2.4, f]), C.orange, MAT(.9, 3.5), I3, false); }
    const bands = [C.red, C.yellow, C.blue, C.yellow, C.red, LILAC, C.green];
    bands.forEach((c, i) => { const u = i / (bands.length - 1), yy = 3.6 + u * 4.6, w = 2.2 + Math.sin(Math.min(1, u * 1.15) * Math.PI) * 2.4 + (u > .8 ? -.6 : 0); g.cyl(S([0, yy, 0]), S([w, .8, w]), c, MAT(.55)); });
    g.sph(S([0, 8.6, 0]), S([3.2, 1.6, 3.2]), C.red, MAT(.55));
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
  function drawBonfire(t) {
    const k = sizeOf(t), g = new Grp(t.p, rY(t.yaw)), S = (v) => v.map((x) => x * k);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; g.sph(S([Math.sin(a) * .85, .12, Math.cos(a) * .85]), S([.36, .26, .32]), STONE, MAT(.4)); }
    for (let i = 0; i < 4; i++) g.cyl(S([0, .32, 0]), S([.16, 1.3, .16]), LOG, MAT(.5), m3mul(rY(i * Math.PI / 4), rZ(1.25)));
    // the flames: three cones, flickering, the hottest inside
    const f = (i) => 1 + Math.sin(G.t * 11 + i * 2.1) * .12 + Math.sin(G.t * 23 + i) * .06;
    g.cone(S([0, .75 * f(0), 0]), S([.95, 1.1 * f(0), .95]), FLAME[0], MAT(.3, 2.2), I3, false);
    g.cone(S([.05, .85 * f(1), 0]), S([.6, 1.1 * f(1), .6]), FLAME[1], MAT(.3, 2.8), rY(G.t), false);
    g.cone(S([-.03, .9 * f(2), .03]), S([.3, .9 * f(2), .3]), FLAME[2], MAT(.3, 3.4), I3, false);
    // two logs to sit on
    for (const sx of [-1, 1]) g.cyl(S([sx * 2.6, .18, 0]), S([.36, 1.6, .36]), LOG, MAT(.5), rX(Math.PI / 2));
  }
  function drawSpeaker(t) {
    const k = sizeOf(t), w = Math.sin(G.t * 16) * t.wob * 0.18, g = new Grp(t.p, m3mul(rY(t.yaw), rZ(w))), S = (v) => v.map((x) => x * k);
    const beat = Math.pow(Math.abs(Math.sin(G.t * Math.PI / 0.6)), 6);   // (100 beats a minute)
    g.box(S([0, .15, 0]), S([1.3, .3, 1.0]), C.dgrey, MAT(.5));
    g.box(S([0, 1.35, 0]), S([1.2, 2.1, .9]), hex('#23272E'), MAT(.6));
    for (const [y, r] of [[.85, .78], [1.75, .5]]) { const p = 1 + beat * .12; g.cyl(S([0, y, .46]), S([r * p, .06, r * p]), C.black, MAT(.4), rX(Math.PI / 2)); g.cyl(S([0, y, .5]), S([r * .35, .04, r * .35]), C.metal, MAT(.9), rX(Math.PI / 2)); }
    // a disco light on top, changing colour on the beat
    const col = DISCO[Math.floor(G.t / 0.6) % DISCO.length];
    g.sph(S([0, 2.6, 0]), S([.5, .5, .5]), col, MAT(.9, 1.4 + beat * 2), rY(G.t * 2), false);
    // notes floating up
    for (let i = 0; i < 3; i++) { const u = (G.t * .4 + i / 3) % 1, x = Math.sin(u * 9 + i * 2) * .6, y = 2.7 + u * 2.2, c = DISCO[i + 1]; if (u > .9) continue; g.sph(S([x, y, .3]), S([.22, .17, .17]), c, MAT(.8, 1), I3, false); g.box(S([x + .09, y + .25, .3]), S([.04, .5, .04]), c, MAT(.8, 1), I3, false); }
  }
  function drawRope(t) {
    const P = ropeRun(t), k = sizeOf(t), half = (P ? P.w : 2.4) + 0.4, f = fwdOf(t.yaw), n = [f[2], 0, -f[0]];
    const end = (s) => { const x = t.p[0] + n[0] * s * half, z = t.p[2] + n[2] * s * half; return [x, hAt(x, z), z]; };
    const A = end(-1), B = end(1);
    for (const e of [A, B]) { W.cyl(add(e, [0, .6 * k, 0]), [.1, 1.2 * k, .1], C.orange, MAT(.6)); W.sph(add(e, [0, 1.25 * k, 0]), [.16, .16, .16], C.white, MAT(.6)); }
    // red and white rope, sagging a little
    const N = 12;
    for (let i = 0; i < N; i++) {
      const u0 = i / N, u1 = (i + 1) / N, sag = (u) => -Math.sin(u * Math.PI) * .25;
      const a = add(vmix(A, B, u0), [0, (1.05 + sag(u0)) * k, 0]), b = add(vmix(A, B, u1), [0, (1.05 + sag(u1)) * k, 0]);
      wbeam(a, b, .07, i % 2 ? C.white : C.red, MAT(.5), 'box');
    }
    // the sign in the middle: a red disc with a white bar
    const m = add(vmix(A, B, .5), [0, .55 * k, 0]), sg = new Grp(m, rY(t.yaw));
    sg.cyl([0, 0, 0], [.7 * k, .06, .7 * k], C.red, MAT(.6), rX(Math.PI / 2)); sg.box([0, 0, .04], [.46 * k, .12 * k, .02], C.white, MAT(.6));
  }
  function drawCannon(t) {
    const k = sizeOf(t), g = new Grp(t.p, rY(t.yaw)), S = (v) => v.map((x) => x * k);
    for (const a of [0, 2.1, 4.2]) g.beam(S([Math.sin(a) * .7, 0, Math.cos(a) * .7]), S([0, 1.9, 0]), .08 * k, C.dgrey, MAT(.8), 'cyl');
    g.cyl(S([0, 2.0, 0]), S([.2, .3, .2]), C.dgrey, MAT(.8));
    const b = g.sub(S([0, 2.35, .3]), rX(-1.2));
    b.cyl([0, 0, 0], S([.95, 1.3, .95]), C.yellow, MAT(.8)); b.cyl(S([0, .66, 0]), S([.8, .04, .8]), C.dgrey, MAT(.8));
    b.sub(S([0, .2, 0]), rY(G.t * 25)).box([0, 0, 0], S([.7, .04, .12]), C.dgrey, MAT(.8), I3, false);
  }
  function draw(cam) {
    // (only what is in view: the stars line every run, and the toys can be anywhere)
    const VW = cam ? viewOf(cam) : null, inView = (p, r) => !VW || sphereIn(VW.P, p, r), ppm = (p) => VW ? VW.k / Math.max(1, len(sub(p, cam.pos))) : 99;
    for (const t of [...T.items, ...melting]) {
      if (t.hide || (t.kind !== 'fireworks' && !inView(add(t.p, [0, 2, 0]), t.big || BIG.has(t.kind) ? 7 : 4))) continue;
      if (t.kind === 'bonfire') drawBonfire(t);
      else if (t.kind === 'speaker') drawSpeaker(t);
      else if (t.kind === 'rope') drawRope(t);
      else if (t.kind === 'cannon') drawCannon(t);
      else if (t.kind === 'snowman') drawSnowman(t);
      else if (t.kind === 'ramp') drawRamp(t);
      else if (t.kind === 'cocoa') drawCocoa(t);
      else if (t.kind === 'hotdog') drawHotdog(t);
      else if (t.kind === 'igloo') drawIgloo(t);
      else if (t.kind === 'rink') drawRink(t);
      else if (t.kind === 'arch') drawArch(t);
      else if (t.kind === 'xmas') drawXmas(t);
      else if (t.kind === 'castle') drawCastle(t);
      else if (t.kind === 'waffle') drawWaffle(t);
      else if (t.kind === 'sauna') drawSauna(t);
      else if (t.kind === 'carousel') drawCarousel(t);
      else if (t.kind === 'wheel') drawWheel(t);
      else if (t.kind === 'lantern') drawLantern(t);
      else if (t.kind === 'slide') drawSlide(t);
      else if (t.kind === 'stage') drawStage(t);
      else if (t.kind === 'tower') drawTower(t);
      else if (t.kind === 'balloon') drawBalloon(t);
      else if (t.kind === 'fireworks') drawLauncher(t);
    }
    // stars: only the near ones while riding
    const near = G.mode === 'fps' && G.sel ? G.sel.pos : null;
    for (const s of T.stars) {
      if (s.taken >= 0 || (near && flat(s.p, near) > 70) || !inView(s.p, 0.6)) continue;
      // (far away: one piece, not five)
      if (ppm(s.p) < 8) { W.box(s.p, [.3, .3, .1], C.yellow, MAT(0.9, 1.7), rY(G.t * 2 + s.ph), false); continue; }
      drawStar(add(s.p, [0, Math.sin(G.t * 2 + s.ph) * .12, 0]), G.t * 2 + s.ph);
    }
    if (typeof BUILD !== 'undefined') BUILD.drawMarks();
    for (const r of T.rockets) W.box(r.p, [.14, .4, .14], C.warm, MAT(.9, 2), I3, false);
    for (const p of T.fx) { if (!inView(p.p, 0.5)) continue; const s = p.s * Math.min(1, p.life / Math.min(.5, p.max)); W.box(p.p, [s, s, s], p.col, MAT(.6, p.em), I3, false); }
    // cups in the hands of the cocoa drinkers
    for (const g of G.guests) if (g.state === 'toy' && g.toy && g.toy.phase === 'drink') {
      const f = fwdOf(g.yaw), r = [f[2], 0, -f[0]];
      if (g.toy.t.kind === 'waffle') W.box(add(g.pos, add(add(scl(f, .32), scl(r, .22)), [0, 1.05 + Math.max(0, Math.sin(G.t * 1.5 + g.id)) * .2, 0])), [.26, .04, .26], WAF, MAT(.5), rY(g.yaw));
      if (g.toy.t.kind === 'hotdog') { const h = add(g.pos, add(add(scl(f, .32), scl(r, .22)), [0, 1.05 + Math.max(0, Math.sin(G.t * 1.5 + g.id)) * .2, 0])), yw = rY(g.yaw + Math.PI / 2); W.box(h, [.3, .08, .1], BUN, MAT(.5), yw); W.box(add(h, [0, .05, 0]), [.34, .06, .06], SAUSAGE, MAT(.7), yw); }
      if (g.toy.t.kind === 'cocoa') W.cyl(add(g.pos, add(add(scl(f, .3), scl(r, .22)), [0, 1.05 + Math.max(0, Math.sin(G.t * 1.5 + g.id)) * .2, 0])), [.12, .15, .12], C.white, MAT(.7));
    }
  }

  // ---------- taps and buttons ----------
  // a tap in the overview: put the chosen toy down, or poke a toy that is already there
  function tap(x, y) {
    if (typeof BUILD !== 'undefined' && BUILD.placing) return BUILD.placeTap(x, y);
    if (T.tool) { if (placeAt(T.tool, x, y) && T.tool === 'fireworks') setTool(null); return true; }
    let best = null, bd = 46;
    for (const t of T.items) { if (t.hide || t.ghost) continue; const big = t.big || BIG.has(t.kind), s = project(add(t.p, [0, big ? 2 : 1, 0])); const d = Math.hypot(s[0] - x, s[1] - y) - (big ? 34 : 0); if (s[2] < 1 && d < bd) { bd = d; best = t; } }
    if (!best) return false;
    if (typeof BUILD !== 'undefined') { if (best.perm) { if (best.build >= 0) BUILD.card(best.build); } else if (best.kind !== 'fireworks') BUILD.cardToy(best); }
    best.wob = 1; best.waveT = 2.5; emit('boing', best.p); puff(add(best.p, [0, 1.6, 0]), 10, 2, 2);
    if (best.kind === 'cocoa') sparkle(add(best.p, [0, 3, 0]), C.warm);
    return true;
  }
  function setTool(tool) {
    T.tool = T.tool === tool ? null : tool;
    document.getElementById('toolHint').textContent = tr(T.tool === 'rope' ? '👆 Tap a run!' : '👆 Tap the snow!');
    document.querySelectorAll('[data-tool]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool === T.tool)));
    document.getElementById('toolHint').hidden = !T.tool;
    document.getElementById('c').style.cursor = T.tool ? 'crosshair' : 'grab';
  }
  function wave(g) { if (!g) return; if (!g.remote) WISHES.note('wave', 1, g.id); g.waveT = 2.5; g.waveCd = G.t + 5; emit('wave', g.pos); }
  function hat(g) {
    if (!g) return;
    if (g.hiding) { toast(tr('👑 That crown stays on!')); return; }
    if (g.remote) return;   // (a friend picks their own hat)
    WISHES.note('hat', 1, g.id);
    const i = HATS.indexOf(g.app.hat ?? null);
    g.app.hat = HATS[(i + 1) % HATS.length];
    puff(add(g.pos, [0, 1.6, 0]), 8, 1.5, 1.5); sparkle(add(g.pos, [0, 1.8, 0]), SPARK[Math.floor(rnd() * SPARK.length)]);
    emit('place', g.pos);
  }

  function init() {
    makeStars(); load();
    document.querySelectorAll('[data-tool]').forEach((b) => { b.onclick = () => setTool(b.dataset.tool); });
    // the second page of toys, and back
    const page = (two) => { document.body.classList.toggle('toys2', two); if (T.tool) setTool(T.tool); emit('place', null); };
    document.getElementById('toysMore').onclick = () => page(true);
    document.getElementById('toysBack').onclick = () => page(false);
  }
  // what is built with stars (build.js): kept on the snow, not saved with the toys, never melting away
  function addPerm(kind, x, z, yaw, extra) { return add1(kind, x, z, yaw, Object.assign({ perm: true }, extra)); }
  function removeBuilt(id) { for (const t of T.items.filter((o) => o.perm && o.build === id)) remove(t); }
  return { state: T, init, update, draw, player, bump, tap, setTool, wave, hat, give, show, placeAt, sync, visitNear, puff, lights, addPerm, removeBuilt, groundAt, okGround, spotAt, moveToy, takeAway, FREE_YAW, get tool() { return T.tool; }, get streak() { return T.streak; }, get items() { return T.items; } };
})();
