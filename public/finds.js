// Brickslope finds: little things hidden on the snow, in new places every in-game morning. A part that hides something
// describes it once (FINDS.add), and this file does the rest: picks the places, hints at one close by (a giggle and a
// few sparks), and counts it as found when the player rides or walks past, or taps it in the overview.
//   troll.js    five gnomes along the Troll Trail
//   seasons.js  presents, Lucia buns, medals or painted eggs all over the resort
// Each device has its own, like its own stars.
// Classic script, loaded after toys.js. game.js calls FINDS.update(dt), FINDS.draw(cam), FINDS.tap(x, y) and
// FINDS.player(g).
'use strict';
const FINDS = (() => {
  const SETS = [];
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  let lastS = null, world = null;

  // spec: { id, n: how many a day, on(): whether there are any now, spots(): [[x, z, yaw]] to choose from,
  //   apart: metres between two of them, r: how near counts, draw(o, far), found(o, how many so far, all) }
  function add(spec) { const S = Object.assign({ list: [], got: 0, ready: false, apart: 8, r: 3 }, spec); SETS.push(S); return S; }
  const onHere = (x, z) => G.world !== 'isle' || isleIn(x, z, 3);
  function hide(S) {
    S.ready = true; S.list = []; S.got = 0; if (S.reset) S.reset();
    const c = S.spots().filter((s) => onHere(s[0], s[1]) && TOYS.okGround(s[0], s[1]));
    for (let gap = S.apart; S.list.length < S.n && gap > 1; gap *= 0.7) {
      for (let k = 0; k < 60 && S.list.length < S.n && c.length; k++) {
        const s = c[Math.floor(Math.random() * c.length)];
        if (S.list.some((o) => Math.hypot(o.p[0] - s[0], o.p[2] - s[1]) < gap)) continue;
        S.list.push({ i: S.list.length, p: [s[0], hAt(s[0], s[1]), s[1]], yaw: s[2] || 0, at: -1, hint: 0 });
      }
    }
  }
  const live = (S) => !S.on || S.on();

  function find(S, o) {
    if (o.at >= 0) return;
    o.at = G.t; S.got++;
    for (let i = 0; i < 2; i++) TOYS.puff(add3(o.p, 0.5), 8, 2, 2);
    emit('help', o.p);
    S.found(o, S.got, S.list.length);
  }
  const add3 = (p, y) => [p[0], p[1] + y, p[2]];

  function update() {
    // a new morning, or the other world: everything hidden again
    const morning = lastS != null && G.dayS != null && G.dayS < lastS - CYC / 2;
    lastS = G.dayS;
    if (morning || world !== G.world) { world = G.world; for (const S of SETS) S.ready = false; }
    for (const S of SETS) if (live(S)) { if (!S.ready) hide(S); } else if (S.ready) { S.ready = false; S.list = []; S.got = 0; }
  }
  // riding or walking past one
  function player(g) {
    for (const S of SETS) for (const o of S.list) {
      if (o.at >= 0) continue;
      const d = flat(o.p, g.pos);
      if (d < S.r) find(S, o);
      else if (d < 11 && G.t > o.hint) { o.hint = G.t + 5; o.wob = G.t; emit(S.sound || 'giggle', o.p); }
    }
  }
  function tap(x, y) {
    let best = null, bd = 40;
    for (const S of SETS) for (const o of S.list) {
      if (o.at >= 0) continue;
      const s = project(add3(o.p, 0.5)), d = Math.hypot(s[0] - x, s[1] - y);
      if (s[2] < 1 && d < bd) { bd = d; best = [S, o]; }
    }
    if (!best) return false;
    find(best[0], best[1]); return true;
  }
  function draw(cam) {
    const VW = viewOf(cam);
    for (const S of SETS) for (const o of S.list) {
      const age = o.at >= 0 ? G.t - o.at : -1;
      if (age > (S.stay || 1.2)) continue;
      if (!sphereIn(VW.P, add3(o.p, 0.6), 1.5)) continue;
      const px = VW.k / Math.max(1, len(sub(o.p, cam.pos)));
      if (px < 3) continue;   // (too small to see)
      S.draw(o, px < 9, age);
      // a twinkle over it now and then, so a sharp eye finds it from above
      const tw = (G.t * 0.35 + o.i * 0.37) % 1;
      if (age < 0 && tw < 0.16) { const s = Math.sin(tw / 0.16 * Math.PI) * 0.22; const R = rZ(G.t * 3); W.box(add3(o.p, 1.5), [s, s * 0.3, s * 0.3], C.yellow, MAT(0.9, 2.6), R, false); W.box(add3(o.p, 1.5), [s * 0.3, s, s * 0.3], C.yellow, MAT(0.9, 2.6), R, false); }
    }
  }
  return { add, update, player, tap, draw, sets: SETS };
})();
