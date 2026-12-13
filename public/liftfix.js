// Brickslope lift breakdowns: now and then a lift stops, and a mechanic climbs a tower to fix it.
//   the stop      the chairs halt and swing on the cable (riders and all); a light blinks orange on the bottom station
//                 and a 🔧 over the lift says what's up. Nobody boards, so the queue grows; after a while some of the
//                 waiting guests give up and go to another lift
//   the mechanic  comes out of the bottom station in orange with a yellow hard hat and a toolbox, walks to one of the
//                 first towers, climbs it, bangs away up there (sparks fly), climbs down, a thumbs up, and the lift
//                 starts again. Ride up to the tower foot and hand up a spanner for a star
//   you           in the queue of a stopped lift, the button lets you leave it; on a stopped chair you just wait
// When and where comes from the lifts' clock (the server's when playing together), so every device sees the same lift
// stop at the same moment and its chairs stay in step: no messages needed.
// Classic script, loaded after snowballs.js: it uses the game's globals (G, W, LIFTL, figure, ...).
// game.js calls LIFTFIX.update(dt), .draw(cam), .hud(), .tap(x, y), .nearby(g), .lost(li, t), .down(li) and .sway(li).
'use strict';
const LIFTFIX = (() => {
  const P = 240, CHANCE = 0.6;              // one chance in each 4 minutes of the clock
  const plans = new Map(), prefix = [];
  const ORANGE = hex('#F97316'), HAT = hex('#FACC15'), BOX = hex('#DC2626');
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

  // the breakdown in period k of the clock (or none): which lift, which tower, and the mechanic's timetable
  function plan(k) {
    if (plans.has(k)) return plans.get(k);
    let p = null;
    if (k >= 1) {
      const r = mulberry32(k * 7919 + 101);
      if (r() < CHANCE) {
        const li = Math.floor(r() * LIFTS.length), L = LIFTL[li], n = L.pts.length;
        const ti = 1 + Math.floor(r() * Math.min(3, n - 2));
        const tw = L.pts[ti], foot = [tw[0] - L.dir[0] * 0.45, hAt(tw[0], tw[2]), tw[2] - L.dir[2] * 0.45];
        const from = add(L.A, add(scl(L.perp, L.T.off + 3), scl(L.dir, -1)));
        from[1] = hAt(from[0], from[2]);
        const top = tw[1] - 1.75, climb = Math.max(2, (top - foot[1]) / 0.9), walk = flat(from, foot) / 2.2;
        const t0 = k * P + 15 + r() * 110, out = t0 + 5, at = out + walk, up = at + climb, fixed = up + 18 + r() * 16, down = fixed + climb, t1 = down + 2;
        p = { k, li, ti, from, foot, top, t0, out, at, up, fixed, down, t1, back: t1 + walk, yaw: Math.atan2(L.dir[0], L.dir[2]) };
      }
    }
    plans.set(k, p);
    return p;
  }
  const now = () => G.liftT || 0;
  const current = (t = now()) => plan(Math.floor(t / P));
  // seconds lift li has stood still before time t (the chairs run on the clock less this)
  function lost(li, t) {
    if (!(t > 0)) return 0;
    const K = Math.floor(t / P), pre = prefix[li] || (prefix[li] = [0]);
    while (pre.length <= K) { const k = pre.length - 1, p = plan(k); pre.push(pre[k] + (p && p.li === li ? p.t1 - p.t0 : 0)); }
    const p = plan(K);
    return pre[K] + (p && p.li === li && t > p.t0 ? Math.min(t, p.t1) - p.t0 : 0);
  }
  function down(li, t = now()) { const p = current(t); return !!p && p.li === li && t >= p.t0 && t < p.t1; }
  // how far the chairs swing: a jolt when it stops, a gentle sway while stopped, a last jolt when it starts again
  function sway(li) {
    const p = current(), t = now();
    if (!p || p.li !== li || t < p.t0 || t > p.t1 + 8) return 0;
    if (t >= p.t1) return 0.1 * Math.exp(-(t - p.t1) / 2.5);
    return 0.16 * Math.exp(-(t - p.t0) / 6) + 0.025;
  }
  const liftName = (li) => G.lifts[li].name;

  // ---------- what happens around it ----------
  let was = null, gaveT = -1, moodT = 0;
  function near(li, r) {
    const g = G.sel, A = G.lifts[li].L.A;
    if (G.mode === 'fps' && g) return (g.lift === li && (g.state === 'queue' || g.state === 'lift')) || flat(g.pos, A) < r;
    return G.mode === 'iso' && flat(G.iso.target, A) < r && G.iso.halfH < 40;
  }
  function update(dt) {
    const t = now(), p = current(t), on = p && t >= p.t0 && t < p.t1 ? p : null;
    if (on !== was) {
      if (on && near(on.li, 60)) { toast(tr('🔧 {lift} has stopped! A mechanic is on the way.', { lift: liftName(on.li) })); emit('crash', G.lifts[on.li].L.A); }
      if (!on && was && near(was.li, 60)) { toast(tr('✅ {lift} is running again!', { lift: liftName(was.li) })); emit('top', G.lifts[was.li].L.A); }
      was = on;
    }
    if (!on) return;
    // the queue: grumbles, and after a while some give up and walk to another lift
    const lf = G.lifts[on.li];
    if ((moodT -= dt) <= 0) {
      moodT = 2.5;
      const w = lf.queue.filter((g) => !g.ctrl && !g.remote);
      if (w.length) feel(w[Math.floor(Math.random() * w.length)], Math.random() < 0.5 ? '😤' : '⏳');
      if (t - on.t0 > 20) for (const g of w) if (Math.random() < 0.04) { let bi = -1, bd = 1e9; G.lifts.forEach((o, i) => { if (i === on.li) return; const d = flat(o.L.A, g.pos) + o.queue.length * 2; if (d < bd) { bd = d; bi = i; } }); if (bi >= 0 && bd < 140) { feel(g, '😤'); joinQueue(g, bi); } }
    }
  }

  // ---------- the player ----------
  function nearby(g) {
    if (g.state === 'queue' && down(g.lift || 0)) return { type: 'liftfix', label: tr('🚶 Leave the queue'), run: () => { unqueue(g); g.state = 'player'; G.pl.v = 0; } };
    const p = current(), t = now();
    if (g.state !== 'player' || !p || t < p.at || t > p.fixed || gaveT === p.k || flat(g.pos, p.foot) > 4) return null;
    return { type: 'liftfix', label: tr('🔧 Hand up a spanner'), run: () => { gaveT = p.k; TOYS.give(1, tr('🔧 Thanks! Just what I needed.'), p.foot); emit('clack', p.foot); } };
  }

  // ---------- drawing ----------
  function mech(p, t) {
    if (t < p.out || t > p.back) return null;
    let pos, yaw = p.yaw, pose = 'walk', arms = null;
    const sw = Math.sin(G.t * 7) * 0.5;
    if (t < p.at) { const u = (t - p.out) / (p.at - p.out); pos = vmix(p.from, p.foot, u); yaw = Math.atan2(p.foot[0] - p.from[0], p.foot[2] - p.from[2]); arms = [[sw, 0.08], [-0.2, 0.1]]; }
    else if (t < p.up) { const u = (t - p.at) / (p.up - p.at); pos = [p.foot[0], mix(p.foot[1], p.top, u), p.foot[2]]; pose = 'climb'; }
    else if (t < p.fixed) { pos = [p.foot[0], p.top, p.foot[2]]; pose = 'work'; const k = Math.sin(G.t * 9); arms = [[-2.4 + k * 0.4, 0.25], [-1.8, 0.2]]; }
    else if (t < p.down) { const u = (t - p.fixed) / (p.down - p.fixed); pos = [p.foot[0], mix(p.top, p.foot[1], u), p.foot[2]]; pose = 'climb'; }
    else if (t < p.t1) { pos = [...p.foot]; pose = 'stand'; arms = [[0.05, 0.08], [-2.9, 0.3]]; yaw = p.yaw + Math.PI; }
    else { const u = (t - p.t1) / (p.back - p.t1); pos = vmix(p.foot, p.from, u); yaw = Math.atan2(p.from[0] - p.foot[0], p.from[2] - p.foot[2]); arms = [[sw, 0.08], [-0.2, 0.1]]; }
    if (pose === 'climb') { const c = Math.sin(G.t * 6); arms = [[-2.6 + c * 0.5, 0.15], [-2.6 - c * 0.5, 0.15]]; }
    return { pos, yaw, pose, arms };
  }
  function draw(cam) {
    const p = current(), t = now();
    if (!p || t < p.t0 - 1 || t > p.back + 1) return;
    const VW = viewOf(cam), L = G.lifts[p.li].L, A = L.A;
    // the warning light on the bottom station, blinking while it stands still
    if (t < p.t1 && sphereIn(VW.P, [A[0], hAt(A[0], A[2]) + 3, A[2]], 3)) {
      const on = Math.sin(G.t * 8) > 0, q = add(A, scl(L.perp, L.T.off + 1.4));
      const y = hAt(A[0], A[2]) + (L.T.kind === 'gondola' ? 4.9 : L.T.kind === 'tbar' ? 2.6 : 3.6);
      W.cyl([q[0], y - 0.5, q[2]], [0.06, 1, 0.06], C.dgrey, MAT(0.8));
      W.sph([q[0], y + 0.1, q[2]], [0.3, 0.3, 0.3], ORANGE, MAT(0.9, on ? 3 : 0.2), I3, false);
    }
    const m = mech(p, t);
    if (!m || !sphereIn(VW.P, [m.pos[0], m.pos[1] + 1, m.pos[2]], 2)) return;
    const look = { skin: SKIN[2], jacket: ORANGE, pants: ORANGE, helmet: HAT, head: 'helmet', goggle: C.dgrey, glove: C.dgrey, stripe: C.yellow };
    const bob = m.pose === 'walk' ? Math.abs(Math.sin(G.t * 7)) * 0.05 : 0;
    const fr = figure(add(m.pos, [0, bob, 0]), m.yaw, Object.assign({}, look, { pose: 'stand', arms: m.arms }));
    // the toolbox in one hand on the way; up the tower it waits at the foot
    const box = m.pose === 'walk' ? add(fr.hands[0], [0, -0.15, 0]) : add(p.foot, [L.perp[0] * 0.6, 0.15, L.perp[2] * 0.6]);
    W.box(box, [0.42, 0.26, 0.22], BOX, MAT(0.8), rY(m.yaw));
    W.box(add(box, [0, 0.17, 0]), [0.24, 0.06, 0.05], C.dgrey, MAT(0.8), rY(m.yaw));
    if (m.pose === 'work') {
      // a spanner, and sparks now and then
      wbeam(fr.hands[0], add(fr.hands[0], [L.dir[0] * 0.35, 0.15, L.dir[2] * 0.35]), 0.04, C.metal, MAT(0.95), 'cyl');
      if (Math.sin(G.t * 3.1) > 0.3) {
        const sr = mulberry32((G.t * 20) | 0), c = add(m.pos, [L.dir[0] * 0.45, 1.9, L.dir[2] * 0.45]);
        for (let i = 0; i < 6; i++) { const s = 0.04 + sr() * 0.05; W.box(add(c, [(sr() - 0.5) * 0.8, (sr() - 0.3) * 0.6, (sr() - 0.5) * 0.8]), [s, s, s], C.yellow, MAT(0.9, 3), I3, false); }
      }
    }
  }
  // a 🔧 over the lift while it stands still (the mechanic's head once he's out)
  function hud() {
    const p = current(), t = now();
    if (!p || t < p.t0 || t >= p.t1 || G.mode === 'enter') return;
    const m = mech(p, t), A = G.lifts[p.li].L.A;
    const at = m ? add(m.pos, [0, 2.4, 0]) : [A[0], hAt(A[0], A[2]) + 5, A[2]];
    const s = project(at);
    if (s[2] > 1 || s[0] < 0 || s[1] < 0 || s[0] > innerWidth || s[1] > innerHeight) return;
    lab('lab bub', '🔧', s);
  }
  function tap(x, y) {
    const p = current(), t = now();
    if (!p || t < p.t0 || t >= p.t1) return false;
    const m = mech(p, t), A = G.lifts[p.li].L.A, s = project(m ? add(m.pos, [0, 1, 0]) : [A[0], hAt(A[0], A[2]) + 3, A[2]]);
    if (s[2] > 1 || Math.hypot(s[0] - x, s[1] - y) > 40) return false;
    toast(tr('🔧 {lift} has stopped. The mechanic is fixing it!', { lift: liftName(p.li) }));
    return true;
  }
  // the card: what a guest in a stopped lift's queue or chair is doing
  function why(g) { return (g.state === 'queue' || g.state === 'lift') && down(g.lift || 0) ? tr('🔧 The lift has stopped') : null; }

  return { update, draw, hud, tap, nearby, lost, down, sway, why, plan, current };
})();
