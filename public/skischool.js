// Brickslope ski school: a teacher in red by the magic carpet, and a class that follows her in a line.
//   the class   beginners (guests on skis who aren't good yet) sometimes go to ski school after a run. When a few are
//               waiting, or one has waited a while, the teacher blows her whistle and the class goes round three times:
//               walk to the magic carpet, ride it up, then follow her down in a snake round the four cones. Every
//               pupil comes out a better skier (their stars on the guest card go up) and off to the lifts.
//   you         ride a skier to the school and press 🎓 to join. You go first behind the teacher: the carpet takes you
//               up, then you ski the cones yourself (hands off, your skis follow her line; steer to go round each
//               cone). After three rounds you get a diploma, and stars: more for more cones.
// At night the school is closed and the teacher goes home. Each device has its own class, like its own guests.
// Classic script, loaded after patrol.js: it uses the game's globals (G, W, Grp, hAt, figure, rider, ...).
// game.js calls SKISCHOOL.update(dt), .draw(cam), .tap(x, y), .nearby(g), .cruise(g), .wants(g) and .keep(g).
'use strict';
const SKISCHOOL = (() => {
  const KEY = 'brickslope.school';
  const ROUNDS = 3, GAP = 1.5, MAXN = 6;
  // the course: from the bottom of the slalom walk to the carpet, ride it up, step off, and ski the cones down
  const CB = [36.5, 61.7], CT = [36.5, 55.4], START = [37.9, 55.1], END = [38.6, 63.4];
  const CONES = [[37.6, 56.6], [39.6, 58.3], [37.6, 60.0], [39.6, 61.7]];
  const SKI = [START, [36.8, 56.6], [40.4, 58.3], [36.8, 60.0], [40.4, 61.7], END];
  const HERE = [38.6, 64.4];                 // where the class waits; the teacher stands facing it
  const SPEED = { walk: 1.4, carpet: 1.1, ski: 1.8 };
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const fwd = (y) => [Math.sin(y), 0, Math.cos(y)];

  // the loop as segments, each a polyline of [x, z] with a kind
  const segs = [];
  let L = 0;
  const seg = (kind, pts) => {
    const c = [0];
    for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    segs.push({ kind, pts, c, a: L, len: c[c.length - 1] }); L += c[c.length - 1];
  };
  seg('walk', [END, CB]);
  seg('carpet', [CB, CT]);
  seg('walk', [CT, START]);
  seg('ski', SKI);
  const SKIS = segs[3];

  // a point d metres round the loop: place, heading and kind (on the carpet: on its belt, not the snow)
  function at(d) {
    d = ((d % L) + L) % L;
    let s = segs[0];
    for (const q of segs) if (d >= q.a) s = q;
    const u = d - s.a;
    let i = 1;
    while (i < s.pts.length - 1 && s.c[i] < u) i++;
    const a = s.pts[i - 1], b = s.pts[i], k = clamp((u - s.c[i - 1]) / Math.max(1e-6, s.c[i] - s.c[i - 1]), 0, 1);
    const x = mix(a[0], b[0], k), z = mix(a[1], b[1], k);
    const y = s.kind === 'carpet' ? mix(hAt(CB[0], CB[1]), hAt(CT[0], CT[1]), (CB[1] - z) / (CB[1] - CT[1])) + 0.14 : hAt(x, z);
    return { p: [x, y, z], yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), kind: s.kind };
  }
  // how far down the slalom a point is (its nearest place on the line), and how far off the line
  function onSki(p) {
    let best = { d: 0, off: 1e9 };
    for (let i = 1; i < SKI.length; i++) {
      const a = SKI[i - 1], b = SKI[i], vx = b[0] - a[0], vz = b[1] - a[1], L2 = vx * vx + vz * vz;
      const t = clamp(((p[0] - a[0]) * vx + (p[2] - a[1]) * vz) / L2, 0, 1), off = Math.hypot(p[0] - a[0] - vx * t, p[2] - a[1] - vz * t);
      if (off < best.off) best = { d: SKIS.c[i - 1] + t * Math.sqrt(L2), off };
    }
    return best;
  }

  const S = {
    ins: { pos: [39.4, 0, 63.6], yaw: Math.PI, sp: 'wait' },
    phase: 'wait', waitT: 0, D: 0, line: [], waiting: [], me: null, round: -1, hits: new Set(), total: 0, flash: [0, 0, 0, 0], ready: false,
  };
  let diplomas = 0;
  try { diplomas = +localStorage.getItem(KEY) || 0; } catch { /* no storage */ }
  const mine = (g) => g && g.ctrl && G.sel === g && G.mode === 'fps';
  const talk = (m) => { if (S.me && mine(S.me)) toast(m); };
  const waitSpot = (i) => { const a = (i - (MAXN - 1) / 2) * 0.42; return [HERE[0] + Math.sin(a) * 2.2, 0, HERE[1] + Math.cos(a) * 0.9 - 0.4]; };
  const member = (g) => S.line.includes(g) || S.waiting.includes(g);

  // the morning's first class: a few beginners already there
  function init() {
    S.ready = true;
    S.ins.pos[1] = hAt(S.ins.pos[0], S.ins.pos[2]);
    let n = 0;
    for (const g of G.guests) {
      if (n >= 3) break;
      if (g.board || g.skill > 0.3 || g.id >= G.crowd || g.ctrl || g.remote || !['queue', 'ski'].includes(g.state)) continue;
      unqueue(g); g.state = 'school'; g.sp = 'wait'; g.pos = waitSpot(n); g.pos[1] = hAt(g.pos[0], g.pos[2]); S.waiting.push(g); n++;
    }
  }

  // a beginner at the bottom of a run: off to ski school now and then (game.js asks, in afterRun)
  function wants(g) {
    if (!S.ready || G.night || g.board || g.skill > 0.35 || g.ctrl || g.remote || g.hiding) return false;
    if (S.waiting.length >= MAXN || Math.hypot(g.pos[0] - HERE[0], g.pos[2] - HERE[1]) > 80 || grng() > 0.3) return false;
    unqueue(g); g.state = 'toSchool'; g.sp = 'walk'; S.waiting.push(g);
    return true;
  }

  // the player: the button by the school (and, while in the class, a way out)
  function nearby(g) {
    if (g.state === 'school') return { type: 'school', label: tr('👋 Leave ski school'), run: () => quit(g, true) };
    if (g.state !== 'player' || member(g)) return null;
    if (Math.hypot(g.pos[0] - HERE[0], g.pos[2] - HERE[1]) > 6 && Math.hypot(g.pos[0] - S.ins.pos[0], g.pos[2] - S.ins.pos[2]) > 5) return null;
    if (G.night) return null;
    return { type: 'school', label: tr('🎓 Join the ski school'), run: () => join(g) };
  }
  function join(g) {
    setWalk(false, true);
    G.pl.v = 0; g.state = 'school'; g.sp = 'wait'; S.waiting.unshift(g); S.me = g; S.total = 0;
    emit('place', g.pos);
    toast(S.phase === 'lesson' ? tr('🎓 Welcome! The next class starts soon: wait here.') : tr('🎓 Welcome to ski school! The class starts in a moment.'));
  }
  function quit(g, say) {
    S.line = S.line.filter((x) => x !== g); S.waiting = S.waiting.filter((x) => x !== g);
    if (S.me === g) S.me = null;
    if (g.ctrl) { g.state = 'player'; G.pl.v = 0; } else joinQueue(g, nextLift(g.pos));
    if (say) toast(tr('👋 Bye, ski school!'));
  }
  // a pupil you let go of in the middle of the cones stays in the class (game.js asks, in releaseToAI)
  function keep(g) {
    if (!S.line.includes(g)) return false;
    g.state = 'school'; if (S.me === g) S.me = null;
    return true;
  }

  // while you ski the cones: the speed to glide at and the heading that follows the teacher's line
  function cruise(g) {
    if (S.me !== g || S.phase !== 'lesson' || g.state !== 'player' || !S.line.includes(g)) return null;
    const o = onSki(g.pos), t = at(SKIS.a + Math.min(SKIS.len, o.d + 2.2));
    return { v: 2.2, yaw: Math.atan2(t.p[0] - g.pos[0], t.p[2] - g.pos[2]) };
  }

  function start() {
    // the ones standing there go; anyone still walking over waits for the next class
    const here = S.waiting.filter((g) => g.state === 'school');
    here.sort((a, b) => (b === S.me) - (a === S.me));
    S.line = here.slice(0, MAXN); S.waiting = S.waiting.filter((g) => !S.line.includes(g));
    S.phase = 'lesson'; S.D = 0; S.round = -1; S.total = 0;
    emit('launch', S.ins.pos);
    if (S.line.includes(S.me)) talk(tr('🎓 Follow the teacher! First the magic carpet.'));
  }
  function graduate(g) {
    S.line = S.line.filter((x) => x !== g);
    if (g === S.me) {
      const n = S.total, stars = 3 + Math.round(n / 3);
      diplomas++;
      try { localStorage.setItem(KEY, String(diplomas)); } catch { /* no storage */ }
      g.state = 'player'; G.pl.v = 0; S.me = null;
      g.skill = Math.min(1, g.skill + 0.12);
      WISHES.note('school'); TOYS.give(stars, tr('🎓 Ski school diploma! {n} of {m} cones.', { n, m: ROUNDS * CONES.length }), g.pos);
      emit('yay', null);
      return;
    }
    g.skill = Math.min(1, g.skill + 0.12); feel(g, '🎓');
    joinQueue(g, nextLift(g.pos));
  }

  function update(dt) {
    if (!S.ready) init();
    // who is still in it (the crowd shrinking, a friend taking a pupil, the ski patrol ...)
    const inIt = (g) => g.state === 'school' || g.state === 'toSchool' || (g === S.me && g.state === 'player');
    S.line = S.line.filter(inIt); S.waiting = S.waiting.filter(inIt);
    if (S.me && (!S.me.ctrl || !member(S.me))) S.me = null;
    for (const g of [...S.line, ...S.waiting]) if (mine(g)) S.me = g;
    const I = S.ins;
    // night: closed, the teacher goes home, the waiting pupils too
    if (G.night && S.phase === 'wait') {
      for (const g of S.waiting) if (!g.ctrl) { if (!goInside(g, 'bed')) joinQueue(g, nextLift(g.pos)); }
      S.waiting = S.waiting.filter((g) => g.ctrl);
      I.off = true;
    } else I.off = false;

    // the waiting ones walk over and stand in a little arc, facing the teacher
    S.waiting.forEach((g, i) => {
      const w = waitSpot(i);
      if (g.state === 'toSchool') { if (stepTo(g, w, 1.6, dt)) { g.state = 'school'; g.sp = 'wait'; } return; }
      if (g.ctrl && g.state !== 'school') return;
      if (flat(g.pos, w) > 0.3) { stepTo(g, w, 1.4, dt); g.sp = 'walk'; } else { g.sp = 'wait'; g.yaw = angLerp(g.yaw, Math.atan2(I.pos[0] - g.pos[0], I.pos[2] - g.pos[2]), Math.min(1, dt * 4)); }
    });

    if (S.phase === 'wait') {
      const home = [39.4, 0, 63.6];
      if (!I.off) { if (flat(I.pos, home) > 0.3) { stepTo(I, home, 1.6, dt); I.sp = 'walk'; } else { I.sp = 'wait'; I.yaw = angLerp(I.yaw, Math.atan2(HERE[0] - I.pos[0], HERE[1] - I.pos[2]), Math.min(1, dt * 4)); } }
      const here = S.waiting.filter((g) => g.state === 'school' && g.sp === 'wait').length;
      S.waitT = here ? S.waitT + dt : 0;
      if (!I.off && here && (here >= 4 || S.waitT > 14 || (S.me && S.waiting.includes(S.me) && S.waitT > 1.5))) start();
      return;
    }

    // the lesson: the teacher leads at the pace of the part of the course she is on; the line follows a step apart
    let v = SPEED[at(S.D).kind];
    const me = S.me && S.line.includes(S.me) ? S.me : null;
    if (me) {
      const k = S.line.indexOf(me), dm = S.D - GAP * (k + 1), r = Math.floor(dm / L), u = dm - r * L;
      if (me.state === 'school' && dm >= 0 && u >= SKIS.a && u < SKIS.a + 1 && r < ROUNDS) {
        // your turn at the cones: you ski them yourself
        const a = at(dm);
        me.state = 'player'; me.pos = a.p; me.yaw = a.yaw; G.pl.v = 1.6; G.pl.walk = false; me.walking = false;
        S.round = r; S.hits = new Set();
        talk(r ? tr('⛷️ Again! Round the cones.') : tr('⛷️ Now you! Ski round the cones.'));
      }
      if (me.state === 'player') {
        const o = onSki(me.pos);
        if (o.off > 7 || flat(me.pos, [38.6, 0, 59.5]) > 12) { talk(tr('👋 You left the ski school.')); quit(me, false); }
        else {
          // the teacher keeps a little ahead of you (waiting if you're slow), and the class stays behind you
          const want = r * L + SKIS.a + o.d + GAP * (k + 1);
          S.D = clamp(S.D + v * dt, want - 0.5, want + 2);
          v = 0;
          CONES.forEach((c, i) => {
            if (S.hits.has(i) || Math.hypot(me.pos[0] - c[0], me.pos[2] - c[1]) > 1.6) return;
            S.hits.add(i); S.flash[i] = G.t; emit('star', [c[0], hAt(c[0], c[1]) + 0.5, c[1]]);
          });
          if (o.d > SKIS.len - 0.5) {   // down: the class takes you along again
            const n = S.hits.size; S.total += n;
            me.state = 'school'; G.pl.v = 0; S.D = r * L + SKIS.a + SKIS.len + GAP * (k + 1);
            talk(n === CONES.length ? tr('🌟 All four cones! Super!') : tr('👍 {n} of 4 cones!', { n }));
          }
        }
      }
    }
    S.D += v * dt;

    const t = at(S.D);
    I.pos = t.p; I.yaw = t.yaw; I.sp = t.kind;
    S.line.slice().forEach((g, k) => {
      if (g === S.me && g.state === 'player') return;
      const d = S.D - GAP * (k + 1);
      if (d < 0) { g.sp = 'wait'; return; }
      if (d >= ROUNDS * L) { graduate(g); return; }
      const a = at(d);
      // beginners wobble a little on the cones
      const wob = a.kind === 'ski' && !g.ctrl ? Math.sin(G.t * 2.3 + g.id) * 0.25 * (1 - g.skill) : 0;
      g.pos = [a.p[0] + Math.cos(a.yaw) * wob, a.p[1], a.p[2] - Math.sin(a.yaw) * wob]; g.yaw = a.yaw; g.sp = a.kind;
    });
    if (!S.line.length) { S.phase = 'wait'; S.waitT = 0; }
  }

  // ---------- drawing: the teacher, the cones (green a moment when you go round one) and a little gate ----------
  const RED = hex('#DC2626'), GREEN = hex('#22C55E');
  function draw(cam) {
    if (!S.ready) return;
    const VW = viewOf(cam);
    if (!sphereIn(VW.P, [38.5, hAt(38.5, 60) + 1, 60], 10)) return;
    for (let i = 0; i < CONES.length; i++) {
      const c = CONES[i], y = hAt(c[0], c[1]), lit = G.t - S.flash[i] < 1.2 || (S.me && S.me.state === 'player' && S.hits.has(i));
      W.cone([c[0], y + 0.28, c[1]], [0.4, 0.56, 0.4], lit ? GREEN : C.orange, MAT(0.8, lit ? 1.6 : 0));
      W.box([c[0], y + 0.3, c[1]], [0.36, 0.06, 0.36], C.white, MAT(0.6));
    }
    // the gate where the class meets: two poles and a striped banner
    const gy = hAt(38.6, 65.6);
    for (const x of [36.4, 40.8]) W.cyl([x, gy + 1.2, 65.6], [0.1, 2.4, 0.1], C.metal, MAT(0.8));
    for (let i = 0; i < 6; i++) W.box([36.75 + i * 0.7, gy + 2.15, 65.6], [0.7, 0.45, 0.05], i % 2 ? C.white : RED, MAT(0.6));
    const I = S.ins;
    if (I.off) return;
    const moving = I.sp === 'ski', walk = I.sp === 'walk';
    const p = add(I.pos, [0, walk ? Math.abs(Math.sin(G.t * 7)) * 0.05 : 0, 0]);
    const look = { skin: SKIN[0], jacket: RED, pants: C.black, skiCol: C.white, head: 'beanie', beanie: RED, glove: C.white };
    if (S.phase === 'wait' && !walk) {
      // waving the class over, or showing how to stand
      const wv = Math.sin(G.t * 5) * 0.3;
      figure(p, I.yaw, Object.assign({}, look, { pose: 'stand', skis: true, arms: [[-2.6 + wv, 0.3], [0.05, 0.08]] }));
    } else rider(p, I.yaw, Object.assign({}, look, { lean: moving ? 0.2 : 0.02, arms: moving ? [[-0.5, 0.5], [-0.5, 0.5]] : undefined }));
  }

  // tapping the school in the overview: a word about it
  function tap(x, y) {
    const s = project([S.ins.pos[0], S.ins.pos[1] + 1, S.ins.pos[2]]);
    if (s[2] > 1 || Math.hypot(s[0] - x, s[1] - y) > 30) return false;
    toast(tr('🎓 The ski school! Ride a skier over here and press 🎓 to join the class.'));
    return true;
  }

  return { update, draw, tap, nearby, cruise, wants, keep, get diplomas() { return diplomas; } };
})();
