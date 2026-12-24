// Brickslope events: two happenings a day for the whole resort, at fixed times of the day.
//   slalom race      late morning on the Red run: gates go up, a start banner at the top and a finish arch at the
//                    bottom, a crowd gathers at the finish, and four racers go down one after another, each timed.
//                    Ride to the start and press 🏁 to race too: 3, 2, 1, go, through the gates (a missed gate
//                    costs two seconds), and your place among the racers gives stars.
//   torchlight       at dusk, a line of skiers with burning torches snakes slowly down the Blue run while guests
//                    watch from the bottom. Ride up to the line and press 🔥 to join it, torch and all: a star, and
//                    more if you ski it to the bottom with them. In the Lucia season (seasons.js) it is a Lucia procession:
//                    white gowns, candles for torches, and Lucia herself first with lights in her hair.
// When: from the day's clock (G.dayS), so playing together everyone has the event at the same time; who races and
// who watches is each device's own, like its guests. A chip under the mission cards says what's on (🎿 to go).
// Classic script, loaded after wishes.js. game.js calls EVENTS.update(dt), .draw(cam), .hud(), .nearby(g),
// .why(g) and .start(kind) (from the console, to have one now).
'use strict';
const EVENTS = (() => {
  // when, in seconds of the day's clock (0 = 7:00, 420 = 17:00, night from about 495)
  const RACE = { kind: 'race', pi: 1, at: 150, go: 172, end: 250, icon: '🏁' };
  const TORCH = { kind: 'torch', pi: 0, at: 455, go: 474, end: 535, icon: '🔥' };
  const PLAN = [RACE, TORCH];
  const RACERS = 4, GAP = 10, WATCH = 9, TORCHES = 11, TSPACE = 2.6, TV = 2.3;
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const free = (g) => !g.ctrl && !g.remote && !g.hiding && !g.grp && g.id < G.crowd;
  let E = null;          // the event on now: { def, P, g: [racers or torches], w: [watchers], ... }
  let forced = null;     // EVENTS.start(): an event now, on a clock of its own
  let you = null;        // the player's part: { kind, phase, t, d, miss, gate } or { kind: 'torch' }

  // the descent's words, for the torches or for Lucia
  const WORDS = {
    torch: { hello: '🔥 Torchlight descent down the {run}! Watch from the bottom, or ride up and join.', join: '🔥 Join the torchlight descent', on: '🔥 You carry a torch in the line!', done: '🔥 What a beautiful torchlight descent!', title: 'Torchlight descent · {run}', in: '🔥 In the torchlight descent', watch: '👀 Watching the torches' },
    lucia: { hello: '🕯️ Lucia comes down the {run}! Watch from the bottom, or ride up and join.', join: '🕯️ Join the Lucia procession', on: '🕯️ You carry a candle in the procession!', done: '🕯️ What a beautiful Lucia procession!', title: 'Lucia · {run}', in: '🕯️ In the Lucia procession', watch: '👀 Watching Lucia' },
  };
  const lucia = () => SEASONS.id === 'lucia', say = () => WORDS[lucia() ? 'lucia' : 'torch'];
  const icon = () => (E.def.kind === 'torch' && lucia() ? '🕯️' : E.def.icon);
  const now = () => (forced ? forced.s0 + (G.t - forced.t0) : G.dayS);
  // a place d metres down run P, lat metres to the side (as the skiers' 'ski' state places them)
  function onRun(P, d, lat) {
    const a = pathAt(P, d), x = a.p[0] - a.d[1] * lat, z = a.p[1] + a.d[0] * lat;
    return { p: [x, hAt(x, z), z], yaw: Math.atan2(a.d[0], a.d[1]) };
  }
  // how far down run P a point is, and how far to the side
  function along(P, x, z) {
    let best = { d: 0, lat: 1e9, off: 1e9 };
    for (let i = 1; i < P.s.length; i++) {
      const a = P.s[i - 1], b = P.s[i], vx = b[0] - a[0], vz = b[1] - a[1], L2 = vx * vx + vz * vz || 1;
      const t = clamp(((x - a[0]) * vx + (z - a[1]) * vz) / L2, 0, 1), px = a[0] + vx * t, pz = a[1] + vz * t;
      const off = Math.hypot(x - px, z - pz);
      if (off < best.off) { const l = Math.sqrt(L2); best = { d: P.c[i - 1] + t * l, lat: ((x - px) * -vz + (z - pz) * vx) / l, off }; }
    }
    return best;
  }
  // the gates of the race: every 7 m, left and right in turn
  function gates(P) {
    const out = [];
    for (let d = 7, k = 0; d < P.len - 5; d += 7, k++) out.push({ d, lat: (k % 2 ? 1 : -1) * P.w * 0.45, col: k % 2 ? C.blue : C.red });
    return out;
  }
  // a racer's line: through the middle of each gate, smoothly from one to the next
  function lineLat(G2, d) {
    if (d <= G2[0].d) return G2[0].lat * (d / G2[0].d);
    for (let i = 1; i < G2.length; i++) if (d <= G2[i].d) { const a = G2[i - 1], b = G2[i], u = (d - a.d) / (b.d - a.d); return mix(a.lat, b.lat, (1 - Math.cos(u * Math.PI)) / 2); }
    return G2[G2.length - 1].lat;
  }
  // a guest taken for the event (and given back after)
  function take(g, role) { unqueue(g); g.toy = null; g.state = 'event'; g.ev = { role }; g.evMv = false; g.evWalk = false; g.arms = null; }
  function giveBack(g) {
    if (g.state !== 'event') { g.ev = null; return; }
    g.ev = null; g.evMv = false; g.evWalk = false; g.arms = null;
    if (G.night && !g.owl && goInside(g, 'bed')) return;
    joinQueue(g, nextLift(g.pos));
  }
  // guests near a place, nearest first (for the crowd), and guests from indoors (racers and torches: they come out)
  function nearby(p, n, r) {
    return G.guests.filter((g) => free(g) && ['ski', 'queue', 'toQueue', 'toPiste', 'idle'].includes(g.state) && flat(g.pos, p) < r)
      .sort((a, b) => flat(a.pos, p) - flat(b.pos, p)).slice(0, n);
  }
  function indoors(n, good) {
    const l = G.guests.filter((g) => free(g) && g.state === 'inside' && !g.board && (!good || g.skill > 0.45));
    // (not enough good skiers indoors: anyone indoors, then skiers off the runs)
    if (l.length < n) l.push(...G.guests.filter((g) => free(g) && g.state === 'inside' && !g.board && !l.includes(g)));
    if (l.length < n) l.push(...G.guests.filter((g) => free(g) && g.state === 'ski' && !g.board && !l.includes(g)));
    return l.slice(0, n);
  }

  // ---------- starting and ending ----------
  function begin(def) {
    const P = G.paths[def.pi];
    E = { def, P, g: [], w: [], gates: def.kind === 'race' ? gates(P) : null, res: [] };
    const top = onRun(P, 1.5, 0), bot = onRun(P, P.len - 1, 0);
    if (def.kind === 'race') {
      // racers out of the lodge, at the start in a row; their times are set now (skill, and a bit of luck)
      const r = mulberry32((G.t * 1000) | 0);
      indoors(RACERS, true).forEach((g, k) => {
        take(g, 'racer'); g.ev.k = k; g.ev.v = 5.2 + g.skill * 2.6 + r() * 0.8; g.ev.d = 0;
        g.ev.time = P.len / g.ev.v + 0.4 + (r() < 0.15 ? 2 : 0);   // (now and then a missed gate)
        const s = onRun(P, 0.5, (k - (RACERS - 1) / 2) * 1.1);
        g.pos = [s.p[0], s.p[1], s.p[2] - 1.5]; g.pos[1] = hAt(g.pos[0], g.pos[2]); g.yaw = s.yaw; E.g.push(g);
      });
    } else {
      indoors(TORCHES, false).forEach((g, k) => {
        take(g, 'torch'); g.ev.k = k;
        const s = onRun(P, 1 + (k % 4) * 0.2, ((k % 4) - 1.5) * 0.9);
        g.pos = [s.p[0] - Math.floor(k / 4) * 0.9 * Math.sin(s.yaw), s.p[1], s.p[2] - Math.floor(k / 4) * 0.9 * Math.cos(s.yaw)]; g.pos[1] = hAt(g.pos[0], g.pos[2]); g.yaw = s.yaw;
        g.arms = [[-0.3, 0.15], [-1.9, 0.25]];   // (the torch held up in the right hand)
        E.g.push(g);
      });
    }
    // the crowd: by the finish, in an arc below the end of the run, facing up it
    nearby(bot.p, WATCH, 70).forEach((g, k) => {
      take(g, 'watch'); g.ev.k = k;
      const a = (k / Math.max(1, WATCH - 1) - 0.5) * 2.2, dir = [Math.sin(bot.yaw), Math.cos(bot.yaw)], R = 4.2 + (k % 2) * 1.1;
      const x = bot.p[0] + dir[0] * R * Math.cos(a) * 0.6 + dir[1] * R * Math.sin(a), z = bot.p[2] + dir[1] * R * Math.cos(a) * 0.6 - dir[0] * R * Math.sin(a);
      g.ev.spot = [x, hAt(x, z), z]; g.ev.face = [bot.p[0] - dir[0] * 6, 0, bot.p[2] - dir[1] * 6];
      E.w.push(g);
    });
    if (G.mode === 'fps' || G.mode === 'iso') toast(def.kind === 'race'
      ? tr('🏁 Slalom race on the {run}! Ride to the start to race, or watch at the finish.', { run: tr(P.name) })
      : tr(say().hello, { run: tr(P.name) }));
    emit('yay', bot.p);
  }
  function finish() {
    if (!E) return;
    if (E.def.kind === 'race' && E.res.length) {
      const top3 = [...E.res].sort((a, b) => a.time - b.time).slice(0, 3).map((r, i) => `${['🥇', '🥈', '🥉'][i]} ${r.name} ${r.time.toFixed(2)} s`).join('  ');
      toast(tr('🏁 Race results: {top}', { top: top3 }));
    }
    for (const g of [...E.g, ...E.w]) giveBack(g);
    if (you && you.kind === 'torch') you = null;
    G.pl.torch = false;   // (the torches go out)
    if (you && you.kind === 'race' && you.phase !== 'run') you = null;
    E = null; forced = null;
  }

  // ---------- every frame ----------
  function update(dt) {
    if (!G || G.dayS == null) return;
    const s = now();
    const def = forced ? (s < forced.def.end ? forced.def : null) : PLAN.find((d) => s >= d.at && s < d.end) || null;
    if (E && (!def || def !== E.def)) finish();
    if (def && !E && s < def.end - 20) begin(def);
    if (E) step(dt, s - E.def.go);
    if (you) youStep(dt);
  }
  // t: seconds since the start ("go"), negative while gathering
  function step(dt, t) {
    const P = E.P;
    // the crowd walks over and watches (cheering whoever comes down)
    for (const g of E.w) {
      if (g.state !== 'event' || g.ctrl) continue;
      if (!g.ev.at) { g.evWalk = true; if (stepTo(g, g.ev.spot, 2.6, dt)) { g.ev.at = true; g.evWalk = false; } }
      else {
        g.yaw = angLerp(g.yaw, Math.atan2(g.ev.face[0] - g.pos[0], g.ev.face[2] - g.pos[2]), Math.min(1, dt * 4));
        g.arms = g.ev.cheer > G.t ? [[-2.8 + Math.sin(G.t * 9 + g.id) * 0.3, 0.3], [-2.8 - Math.sin(G.t * 9 + g.id) * 0.3, 0.3]] : null;
      }
    }
    const cheer = (e) => { for (const w of E.w) if (w.ev && w.ev.at) { w.ev.cheer = G.t + 2.5; if (Math.random() < 0.5) feel(w, e); } };
    if (E.def.kind === 'race') {
      for (const g of E.g) {
        if (g.state !== 'event' || g.ctrl) continue;
        const ev = g.ev, t0 = ev.k * GAP;
        if (ev.done) continue;
        if (t < t0) { g.evMv = false; continue; }           // (waiting a turn at the start)
        const tt = t - t0;
        ev.d = Math.min(P.len, P.len * Math.min(1, tt / ev.time) ** 1.05);
        const o = onRun(P, ev.d, lineLat(E.gates, ev.d));
        const mv = [o.p[0] - g.pos[0], o.p[2] - g.pos[2]];
        g.pos = o.p; g.evMv = true;
        if (Math.hypot(mv[0], mv[1]) > 1e-4) g.yaw = angLerp(g.yaw, Math.atan2(mv[0], mv[1]), Math.min(1, dt * 10));
        if (tt >= ev.time) {
          ev.done = true; g.evMv = false; E.res.push({ name: g.name, time: ev.time, you: false });
          cheer('🙌'); feel(g, '😄');
          if (you && you.kind === 'race' && G.mode === 'fps') toast(tr('⏱️ {name}: {time} s', { name: g.name, time: ev.time.toFixed(2) }));
        }
      }
    } else {
      for (const g of E.g) {
        if (g.state !== 'event' || g.ctrl) continue;
        const ev = g.ev;
        if (ev.done) continue;
        const d = (t - ev.k * TSPACE / TV) * TV;
        if (d <= 0) { g.evMv = false; continue; }
        if (d >= P.len - 1) {
          ev.done = true; g.evMv = false; feel(g, '😊');
          if (E.g.every((o) => !o.ev || o.ev.done)) { cheer('👏'); if (you && you.kind === 'torch') torchDone(); }
          continue;
        }
        const o = onRun(P, d, P.w * 0.5 * Math.sin(d * 0.32)), mv = [o.p[0] - g.pos[0], o.p[2] - g.pos[2]];
        g.pos = o.p; g.evMv = true;
        if (Math.hypot(mv[0], mv[1]) > 1e-4) g.yaw = angLerp(g.yaw, Math.atan2(mv[0], mv[1]), Math.min(1, dt * 6));
      }
    }
  }

  // ---------- you ----------
  function nearbyAct(g) {
    if (!E || !g || g.state !== 'player' || you) return null;
    if (E.def.kind === 'race') {
      const st = onRun(E.P, 0.5, 0).p;
      if (flat(g.pos, st) > 7) return null;
      return { type: 'race', label: tr('🏁 Race!'), run() { raceStart(g); } };
    }
    if (!E.g.some((o) => o.ev && !o.ev.done && flat(o.pos, g.pos) < 6)) return null;
    return { type: 'torch', label: tr(say().join), run() {
      you = { kind: 'torch', t: G.t }; G.pl.torch = true; TOYS.give(1, tr(say().on), g.pos); WISHES.note('torch');
    } };
  }
  function raceStart(g) {
    if (G.pl.walk) setWalk(false, true);
    you = { kind: 'race', phase: 'count', t: G.t, miss: 0, gate: 0, d: 0 };
    toast(tr('🏁 3…'));
  }
  function youStep() {
    const g = G.sel, P = E ? E.P : null;
    if (!g || !g.ctrl || G.mode !== 'fps' || g.state !== 'player') { if (you && you.kind === 'torch') G.pl.torch = false; you = null; return; }
    if (you.kind === 'torch') { if (!E) { G.pl.torch = false; you = null; } return; }
    if (!P) { you = null; return; }
    if (you.phase === 'count') {
      // held at the start, facing down, for the count
      const s = onRun(P, 0.6, 0), k = G.t - you.t;
      g.pos = [...s.p]; g.yaw = s.yaw; G.pl.v = 0;
      const n = 3 - Math.floor(k);
      if (n !== you.n) { you.n = n; if (n > 0) toast(tr('🏁 {n}…', { n })); emit('boing', g.pos); }
      if (k >= 3) { you.phase = 'run'; you.t = G.t; G.pl.v = 2.5; toast(tr('🏁 Go!')); emit('whoosh', g.pos); }
      return;
    }
    const a = along(P, g.pos[0], g.pos[2]);
    if (a.off > P.w + 12 || G.t - you.t > 60) { toast(tr('🏁 Out of the race!')); you = null; return; }
    // through each gate as you pass it (between the poles, or two seconds on the clock)
    while (you.gate < E.gates.length && a.d >= E.gates[you.gate].d) {
      const gt = E.gates[you.gate];
      if (Math.abs(a.lat - gt.lat) > 1.35) { you.miss++; toast(tr('🚩 Missed a gate! +2 s')); }
      you.gate++;
    }
    you.d = a.d;
    if (a.d >= P.len - 1.5) raceDone(g, G.t - you.t + you.miss * 2);
  }
  function raceDone(g, time) {
    const field = (E ? E.g : []).filter((o) => o.ev && o.ev.role === 'racer').map((o) => o.ev.time);
    const place = 1 + field.filter((x) => x < time).length;
    const stars = place === 1 ? 6 : place <= 3 ? 3 : 1;
    if (E) { E.res.push({ name: tr('You'), time, you: true }); for (const w of E.w) if (w.ev && w.ev.at) { w.ev.cheer = G.t + 3; feel(w, '🙌'); } }
    TOYS.give(stars, tr('🏁 {time} s: {place}!', { time: time.toFixed(2), place: tr(['🥇 You won', '🥈 Second', '🥉 Third', 'Fourth', 'Fifth'][place - 1] || 'Finished') }), g.pos);
    WISHES.note('race');
    if (place === 1) emit('yay', g.pos);
    you = null;
  }
  function torchDone() {
    const g = G.sel;
    if (!g || !E) return;
    const bot = onRun(E.P, E.P.len - 1, 0).p;
    if (flat(g.pos, bot) < 20) TOYS.give(4, tr(say().done), g.pos);
  }

  // ---------- drawing ----------
  function pole(p, col, h = 1.4) { W.cyl([p[0], p[1] + h / 2, p[2]], [0.06, h, 0.06], col, MAT(0.9)); }
  function banner(a, b, col, h = 2.4) {
    pole(a, C.dgrey, h); pole(b, C.dgrey, h);
    const m = [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + h - 0.25, (a[2] + b[2]) / 2], L = flat(a, b);
    W.box(m, [L, 0.45, 0.06], col, MAT(0.8, 0.4), rY(Math.atan2(b[2] - a[2], -(b[0] - a[0])) + Math.PI / 2));
  }
  function torch(p, k) {
    if (lucia()) { const f = 1 + Math.sin(G.t * 15 + k * 2.1) * .12; W.cyl([p[0], p[1] + .2, p[2]], [.08, .42, .08], C.white, MAT(.5)); W.sph([p[0], p[1] + .5, p[2]], [.11 * f, .22 * f, .11 * f], C.yellow, MAT(.9, 3.6), I3, false); return; }
    W.cyl([p[0], p[1] + 0.25, p[2]], [0.05, 0.5, 0.05], C.wood, MAT(0.6));
    const f = 0.24 + Math.sin(G.t * 17 + k * 2.1) * 0.04 + Math.sin(G.t * 29 + k) * 0.02;
    W.sph([p[0], p[1] + 0.58, p[2]], [f, f * 1.5, f], C.orange, MAT(0.9, 3.2), I3, false);
    W.sph([p[0], p[1] + 0.66, p[2]], [f * 0.55, f, f * 0.55], C.yellow, MAT(0.9, 4), I3, false);
  }
  const handOf = (g) => { const f = [Math.sin(g.yaw), Math.cos(g.yaw)], s = g.app.scale || 1; return [g.pos[0] + f[1] * -0.28 * s + f[0] * 0.25 * s, g.pos[1] + 1.55 * s + (g.jy || 0), g.pos[2] - f[0] * -0.28 * s + f[1] * 0.25 * s]; };
  function draw() {
    if (E) {
      const P = E.P;
      if (E.def.kind === 'race') {
        // each gate: two poles and a banner between them, across the run
        for (const gt of E.gates) {
          const a = onRun(P, gt.d, gt.lat - 1.2).p, b = onRun(P, gt.d, gt.lat + 1.2).p, y = Math.max(a[1], b[1]);
          pole(a, gt.col, 1.8); pole(b, gt.col, 1.8);
          const m = [(a[0] + b[0]) / 2, y + 1.45, (a[2] + b[2]) / 2], R = rY(Math.atan2(b[0] - a[0], b[2] - a[2]));
          W.box(m, [0.05, 0.6, 2.3], gt.col, MAT(0.8, 0.5), R); W.box(add(m, [0, -0.38, 0]), [0.06, 0.1, 2.3], C.white, MAT(0.6), R);
        }
        banner(onRun(P, 0.8, -P.w - 0.6).p, onRun(P, 0.8, P.w + 0.6).p, C.orange);
        banner(onRun(P, P.len - 1.5, -P.w - 0.8).p, onRun(P, P.len - 1.5, P.w + 0.8).p, C.green);
      }
      if (E.def.kind === 'torch') for (const g of E.g) if (g.state === 'event' && !g.ev.done) torch(handOf(g), g.ev.k);
    }
    // yours (seen from behind; first person, held out to the right)
    const g = G.sel;
    if (G.pl.torch && g && g.state === 'player') {
      if (G.vk > 0.5) torch(handOf(g), 99);
      else { const E2 = eyeOf(g), f = [Math.sin(E2.yaw), Math.cos(E2.yaw)]; torch([E2.eye[0] + f[0] * 0.8 - f[1] * 0.45, E2.eye[1] - 0.75, E2.eye[2] + f[1] * 0.8 + f[0] * 0.45], 99); }
    }
  }

  // ---------- the chip, the card ----------
  let hudT = 0, chipKey = '';
  function chipTarget() { if (!E) return null; const P = E.P; return E.def.kind === 'race' ? onRun(P, 0.5, 0).p : onRun(P, P.len - 1, 0).p; }
  function hud() {
    if ((hudT++) % 6) return;
    const el = document.getElementById('evChip');
    if (!el) return;
    const on = E && G.mode !== 'enter' && G.mode !== 'drive' && !(G.mode === 'fps' && G.sel && onSky(G.sel.pos[0], G.sel.pos[2]));   // (not up on Penguin Island)
    el.hidden = !on;
    if (!on) return;
    const t = chipTarget(), d = G.mode === 'fps' && G.sel ? Math.round(flat(G.sel.pos, t)) : null;
    const title = E.def.kind === 'race' ? tr('Slalom race · {run}', { run: tr(E.P.name) }) : tr(say().title, { run: tr(E.P.name) });
    const key = `${icon()}${title}${d ?? ''}${G.mode}${I18N.lang}`;
    if (key !== chipKey) {
      chipKey = key;
      el.innerHTML = `<span class="me">${icon()}</span><b>${title}${d != null ? ` · ${d} m` : ''}</b>${G.mode === 'iso' ? `<button class="go">${tr('🎿 Go!')}</button>` : ''}`;
    }
    const mb = document.getElementById('missions'), r = mb.hidden ? null : mb.getBoundingClientRect();
    el.style.top = r && r.height ? `${r.bottom + 6}px` : '';
  }
  function onChip(e) {
    if (!E || G.mode !== 'iso') return;
    const t = chipTarget();
    if (!e.target.closest('.go')) { flyTo(t, 14); return; }
    // ride as the skier nearest the start (to race) or the finish (to watch)
    let best = null, bd = 1e9;
    for (const g of G.guests) {
      if (g.hiding || g.remote || !['ski', 'queue', 'toQueue', 'toPiste', 'toLodge'].includes(g.state)) continue;
      const d = flat(g.pos, t);
      if (d < bd) { bd = d; best = g; }
    }
    if (best) enter(best);
  }
  addEventListener('DOMContentLoaded', () => { const el = document.getElementById('evChip'); if (el) el.addEventListener('click', onChip); });
  function why(g) {
    if (g.state !== 'event' || !g.ev) return null;
    if (g.ev.role === 'racer') return g.ev.done ? tr('🏁 Raced: {time} s', { time: g.ev.time.toFixed(2) }) : tr('🏁 In the slalom race');
    if (g.ev.role === 'torch') return tr(say().in);
    return E && E.def.kind === 'race' ? tr('👀 Watching the race') : tr(say().watch);
  }
  function start(kind) {
    const def = kind === 'torch' ? TORCH : RACE;
    if (E) finish();
    forced = { def, s0: def.at, t0: G.t };
    return def.kind;
  }

  return { update, draw, hud, nearby: nearbyAct, why, start, get on() { return E; } };
})();
