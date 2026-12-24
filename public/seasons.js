// Brickslope seasons: the resort dresses up for the time of year, in the places children already know.
//   which one    from the device's date: Lucia (10-14 December), Christmas (all December to 13 January, with fireworks
//                at New Year), the winter break (February to 8 March) and Easter (from Palm Sunday to Easter Monday).
//                ⚙️ picks another one, or none; ?season=easter in the address does it for a visit.
//   the village  something big in front of the lodge: a Christmas tree with strings of lights, the same tree with
//                candles and snow lanterns, a winner's podium, or a pot of birch twigs with feathers and giant eggs.
//                Garlands hang over the way in to every lift, some guests wear hats for it, and the troll joins in.
//   to find      presents, saffron buns, medals or painted eggs, six a day beside the green runs (finds.js).
//   in the sky   at night Santa's sleigh flies round the mountains, or the Easter witches on their brooms. Tap them, or
//                be under them as they pass, for a present.
//   events       at Lucia the torchlight descent is a Lucia procession (events.js asks SEASONS.id).
// Each device decides for itself; nothing of it is sent.
// Classic script, loaded after troll.js. game.js calls SEASONS.update(dt), .draw(cam), .tap(x, y), .dress(g) for what a
// guest wears, and hatOn draws the hats; troll.js calls SEASONS.troll(...).
'use strict';
const SEASONS = (() => {
  const KEY = 'brickslope.season';
  const IDS = ['lucia', 'xmas', 'sport', 'easter'];
  const HELLO = {
    xmas: '🎄 Merry Christmas! Look for presents on the snow.', lucia: '🕯️ Happy Lucia! Look for saffron buns on the snow.',
    sport: '🏅 It is the winter break! Look for medals on the snow.', easter: '🐣 Happy Easter! Look for painted eggs on the snow.',
  };
  const X = {
    gold: hex('#FFC93C'), pink: hex('#FF7EB6'), purple: hex('#A77BFF'), lime: hex('#9BE15D'), bun: hex('#F2B134'), bunD: hex('#D98E1F'), raisin: hex('#4A2A1A'),
    flame: hex('#FFD27A'), snow: hex('#EEF5FB'), birch: hex('#7A5A44'), deer: hex('#9A6B43'), santa: hex('#D3262C'), gown: hex('#FAFAF7'), wood: hex('#8A5A34'), night: hex('#2B2A4C'),
  };
  const BULBS = [C.red, X.gold, C.green, C.azure, X.pink], FEATHER = [C.yellow, X.pink, X.lime, X.purple, C.orange];
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

  // ---------- which season ----------
  // Easter Sunday of a year (the Gregorian computus)
  function easter(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const n = h + l - 7 * m + 114; return new Date(y, Math.floor(n / 31) - 1, n % 31 + 1);
  }
  function byDate(now) {
    const m = now.getMonth() + 1, d = now.getDate();
    if (m === 12 && d >= 10 && d <= 14) return 'lucia';
    if (m === 12 || (m === 1 && d <= 13)) return 'xmas';
    const days = Math.round((new Date(now.getFullYear(), m - 1, d) - easter(now.getFullYear())) / 864e5);
    if (days >= -7 && days <= 1) return 'easter';
    if (m === 2 || (m === 3 && d <= 8)) return 'sport';
    return null;
  }
  let choice = 'auto', id = null, hello = 0;
  try { choice = localStorage.getItem(KEY) || 'auto'; } catch { /* no storage */ }
  try { const q = new URLSearchParams(location.search).get('season'); if (q && (IDS.includes(q) || q === 'none' || q === 'auto')) choice = q; } catch { /* no address */ }
  function decide() {
    const was = id; id = IDS.includes(choice) ? choice : choice === 'none' ? null : byDate(new Date());
    if (id !== was) { hello = id ? 1 : 0; fly = null; }
  }
  function choose(c) { choice = c; try { localStorage.setItem(KEY, c); } catch { /* no storage */ } decide(); }
  const newYear = () => { const d = new Date(), m = d.getMonth() + 1; return id === 'xmas' && ((m === 12 && d.getDate() === 31) || (m === 1 && d.getDate() === 1)); };

  // ---------- things to find ----------
  let near = null;
  function spots() {
    if (near) return near;
    near = [];
    for (const P of G.paths) if (P.diff === 0 && !P.off) for (let d = 5; d < P.len - 3; d += 2.5) for (const s of [-1, 1]) { const a = pathAt(P, d), w = s * (P.w + 1.6); near.push([a.p[0] - a.d[1] * w, a.p[1] + a.d[0] * w, a.d[0] * 3 + d]); }
    for (const [x, z] of [[47, 62], [61, 63], [57, 70], [66, 60], [45, 53], [33, 57], [31, 64], [24, 66], [28, 74], [36, 67]]) near.push([x, z, x]);
    return near;
  }
  const SET = {
    xmas: { got: '🎁 A present! {n} of {all}', all: '🎅 You found every present!', draw(g, i) { present(g, i, .95); } },
    lucia: { got: '🥐 A saffron bun! {n} of {all}', all: '🕯️ You found every saffron bun!', draw(g) { bun(g); } },
    sport: { got: '🏅 A medal! {n} of {all}', all: '🏆 You found every medal!', draw(g) { medal(g.sub([0, 1.05, 0], rY(G.t * 1.6)), 1); } },
    easter: { got: '🥚 An Easter egg! {n} of {all}', all: '🐣 You found every Easter egg!', draw(g, i) { egg(g, i, .85); } },
  };
  for (const k of IDS) FINDS.add({
    id: 'season-' + k, n: 6, apart: 16, r: 2.8, stay: .9, on: () => id === k, spots,
    draw(o, far, age) { const up = age >= 0 ? Math.sin(Math.min(1, age / .9) * Math.PI / 2) * 1.6 : 0; SET[k].draw(new Grp([o.p[0], o.p[1] + up, o.p[2]], rY(o.yaw + (age >= 0 ? age * 9 : 0))), o.i, far); },
    found(o, n, all) {
      WISHES.note('season'); TOYS.give(1, tr(SET[k].got, { n, all }), o.p);
      if (n === all) setTimeout(() => { TOYS.give(8, tr(SET[k].all), o.p); emit('yay', o.p); }, 2400);
    },
  });
  function present(g, i, s) {
    const c = [C.red, C.azure, C.green, X.purple, X.pink, C.orange][i % 6], r = i % 2 ? C.white : X.gold, M = MAT(.6);
    g.box([0, .4 * s, 0], [.9 * s, .8 * s, .9 * s], c, M); g.box([0, .41 * s, 0], [.93 * s, .82 * s, .18 * s], r, M); g.box([0, .41 * s, 0], [.18 * s, .82 * s, .93 * s], r, M);
    for (const sx of [-1, 1]) g.sph([sx * .17 * s, .93 * s, 0], [.36 * s, .24 * s, .16 * s], r, M, rZ(sx * .5));
  }
  function bun(g) {
    // an S of dough, curled in at both ends, a raisin in each curl
    g.cyl([0, .06, 0], [1.5, .1, 1.5], C.white, MAT(.7));
    for (let i = 0; i <= 14; i++) { const u = i / 14 * 2 - 1, a = u * 4.1, r = .52 * Math.min(1, 1.25 - Math.abs(u) * .8), x = Math.sign(u) * .26 + Math.cos(a + (u < 0 ? 0 : Math.PI)) * r * .62 * (u === 0 ? 0 : 1), z = Math.sin(a) * r * .8 + u * .1; g.sph([x, .28, z], [.36, .32, .36], i % 2 ? X.bun : X.bunD, MAT(.75)); }
    for (const s of [-1, 1]) g.sph([s * .28, .42, s * .12], [.15, .13, .15], X.raisin, MAT(.7));
  }
  function medal(g, s) {
    for (const sx of [-1, 1]) g.box([sx * .2 * s, .62 * s, 0], [.18 * s, .85 * s, .05 * s], sx < 0 ? C.blue : C.yellow, MAT(.5), rZ(sx * -.42));
    g.cyl([0, 0, 0], [.95 * s, .14 * s, .95 * s], X.gold, MAT(.95, .35), rX(Math.PI / 2)); g.box([0, 0, 0], [.3 * s, .3 * s, .18 * s], C.white, MAT(.8), rZ(Math.PI / 4));
  }
  function egg(g, i, s) {
    const a = FEATHER[i % 5], b = FEATHER[(i + 2) % 5];
    g.sph([0, .62 * s, 0], [.92 * s, 1.24 * s, .92 * s], a, MAT(.8)); g.cyl([0, .62 * s, 0], [.945 * s, .2 * s, .945 * s], C.white, MAT(.7)); g.cyl([0, .62 * s, 0], [.96 * s, .08 * s, .96 * s], b, MAT(.7));
    for (let k = 0; k < 6; k++) { const q = k / 6 * 6.283; g.sph([Math.sin(q) * .37 * s, .96 * s, Math.cos(q) * .37 * s], [.15 * s, .15 * s, .15 * s], b, MAT(.7)); g.sph([Math.sin(q + .5) * .39 * s, .3 * s, Math.cos(q + .5) * .39 * s], [.13 * s, .13 * s, .13 * s], C.white, MAT(.7)); }
  }

  // ---------- the village and the lifts ----------
  const VC = [59.2, 64.2];
  function string(a, b, n, sag, f) { for (let i = 0; i <= n; i++) { const u = i / n, p = vmix(a, b, u); p[1] -= Math.sin(u * Math.PI) * sag; if (i) wbeam(string.q, p, .03, C.dgrey, MAT(.4), 'cyl'); string.q = p; if (i && i < n) f(p, i); } }
  const bulb = (p, i, c = BULBS[i % 5]) => W.sph([p[0], p[1] - .1, p[2]], [.2, .24, .2], c, MAT(.7, (G.night ? 2 : .5) * (.7 + .3 * Math.sin(G.t * 2.4 + i * 1.7))), I3, false);
  function candle(g, p, s) { g.cyl([p[0], p[1] + .16 * s, p[2]], [.1 * s, .32 * s, .1 * s], C.white, MAT(.5)); g.sph([p[0], p[1] + .42 * s, p[2]], [.12 * s, .22 * s, .12 * s], X.flame, MAT(.8, G.night ? 3 : 1.6), I3, false); }
  function tree(g, lucia) {
    g.cyl([0, .5, 0], [.6, 1, .6], C.trunk, MAT(.4));
    const L = [[1.75, 4.2, 2.2], [3.1, 3.5, 1.9], [4.3, 2.7, 1.6], [5.4, 1.9, 1.3], [6.25, 1.1, 1]];
    for (const [y, w, h] of L) { g.cone([0, y, 0], [w, h, w], C.pine, MAT(.5)); }
    for (let i = 0; i < 34; i++) { const u = i / 34, a = u * 6.283 * 4.5, y = 1.05 + u * 5, r = 1.98 * (1 - u) + .3; if (lucia) { if (i % 2 === 0) candle(g, [Math.sin(a) * r, y, Math.cos(a) * r], .9); } else { const s = i % 3 ? .2 : .34; g.sph([Math.sin(a) * r, y, Math.cos(a) * r], [s, s, s], BULBS[i % 5], MAT(.8, (G.night ? 1.7 : .35) * (i % 3 ? .75 + .4 * Math.sin(G.t * 2.2 + i * 2) : .4)), I3, false); } }
    const st = g.sub([0, 7.05, 0], rY(G.t * .5)); for (const r of [0, Math.PI / 4]) st.box([0, 0, 0], [.72, .72, .16], X.gold, MAT(.8, G.night ? 2.4 : 1), rZ(r), false);
  }
  function centre(px) {
    const g = new Grp([VC[0], hAt(VC[0], VC[1]), VC[1]], rY(.6)), at = (x, z, y = 0) => { const q = g.at([x, 0, z]); return [q[0], hAt(q[0], q[2]) + y, q[2]]; };
    if (id === 'xmas' || id === 'lucia') {
      tree(g, id === 'lucia');
      if (id === 'xmas') {
        [[1.9, 1.5, 0, 1.0], [2.5, .3, 1, .75], [.6, 2.5, 2, .9], [-1.2, 2.2, 3, .7], [-2.4, .8, 5, .95]].forEach(([x, z, i, s]) => present(new Grp(at(x, z), rY(i)), i, s));
        if (px > 5) for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + .5, e = at(Math.sin(a) * 4.6, Math.cos(a) * 4.6), t = [e[0], e[1] + 2.7, e[2]]; W.cyl([e[0], e[1] + 1.35, e[2]], [.1, 2.7, .1], C.dgrey, MAT(.7)); string(g.at([0, 6.4, 0]), t, 8, .7, (p, i) => bulb(p, i + k)); }
      } else for (let k = 0; k < 8; k++) {
        // snow lanterns: little pyramids of snowballs with a light inside
        const a = k / 8 * 6.283, e = at(Math.sin(a) * 3.7, Math.cos(a) * 3.7);
        W.sph([e[0], e[1] + .3, e[2]], [.42, .5, .42], X.flame, MAT(.6, G.night ? 2.6 : .9), I3, false);
        for (const [y, n, r] of [[.16, 7, .46], [.42, 5, .32], [.66, 3, .18]]) for (let i = 0; i < n; i++) { const b = i / n * 6.283 + y * 3; W.sph([e[0] + Math.sin(b) * r, e[1] + y, e[2] + Math.cos(b) * r], [.3, .28, .3], X.snow, MAT(.3, G.night ? .25 : 0)); }
      }
    } else if (id === 'sport') {
      // the winner's podium, a cup, and flags all round
      [[0, 1.3, 1, X.gold], [-1.6, .9, 2, C.grey], [1.6, .6, 3, C.orange]].forEach(([x, h, n, c]) => { g.box([x, h / 2, 0], [1.55, h, 1.5], C.white, MAT(.5)); g.box([x, h - .06, 0], [1.6, .14, 1.55], c, MAT(.8)); for (let i = 0; i < n; i++) g.box([x + (i - (n - 1) / 2) * .26, h * .5, .77], [.14, .44, .04], C.blue, MAT(.6)); });
      g.cyl([0, 1.45, 0], [.5, .24, .5], C.dgrey, MAT(.7)); g.cyl([0, 1.72, 0], [.14, .4, .14], X.gold, MAT(.95, .3)); g.sph([0, 2.1, 0], [.72, .7, .72], X.gold, MAT(.95, .3)); g.cyl([0, 2.34, 0], [.8, .1, .8], X.gold, MAT(.95, .3)); for (const s of [-1, 1]) g.box([s * .46, 2.1, 0], [.12, .44, .12], X.gold, MAT(.95, .3), rZ(s * -.3));
      const N = 6, top = []; for (let k = 0; k < N; k++) { const a = k / N * 6.283, e = at(Math.sin(a) * 4, Math.cos(a) * 4); W.cyl([e[0], e[1] + 1.6, e[2]], [.1, 3.2, .1], C.white, MAT(.7)); W.sph([e[0], e[1] + 3.25, e[2]], [.22, .22, .22], X.gold, MAT(.9)); top.push([e[0], e[1] + 3.1, e[2]]); }
      if (px > 5) for (let k = 0; k < N; k++) string(top[k], top[(k + 1) % N], 7, .5, flag);
    } else {
      // birch twigs with feathers in a pot, giant eggs, and chicks hopping round
      g.cyl([0, .55, 0], [1.5, 1.1, 1.5], C.azure, MAT(.7)); g.cyl([0, 1.1, 0], [1.7, .16, 1.7], C.white, MAT(.7));
      for (let i = 0; i < 11; i++) { const a = i * 2.4, t = .2 + (i % 4) * .13, l = 3.6 + (i % 3) * .5, sw = Math.sin(G.t * 1.1 + i) * .03, e = [Math.sin(a) * Math.sin(t + sw) * l, 1 + Math.cos(t + sw) * l, Math.cos(a) * Math.sin(t + sw) * l]; g.beam([0, 1, 0], e, .08, X.birch, MAT(.3), 'cyl');
        for (const [u, k] of [[1, 0], [.72, 1], [.5, 2]]) { const f = vmix([0, 1, 0], e, u); g.sph(f, [.5, .3, .42], FEATHER[(i + k) % 5], MAT(.2, .25), rZ(a + k)); g.sph(add(f, [.12, .14, .1]), [.3, .34, .3], FEATHER[(i + k) % 5], MAT(.2, .25)); } }
      [[2.6, 1.2, 0, 1.6], [-2.4, 1.7, 1, 1.35], [.3, 3, 2, 1.1], [-1.8, -2.2, 3, 1.3], [2.3, -1.6, 4, 1.15]].forEach(([x, z, i, s]) => egg(new Grp(at(x, z), rZ((i % 2 ? 1 : -1) * .1)), i, s));
      for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 + G.t * .12, h = Math.max(0, Math.sin(G.t * 5 + k * 2)) * .22, e = at(Math.sin(a) * 4, Math.cos(a) * 4, h), q = new Grp(e, m3mul(g.R, rY(a + Math.PI / 2))); chick(q); }
    }
  }
  function chick(q) { q.sph([0, .28, 0], [.5, .46, .54], C.yellow, MAT(.3)); q.sph([0, .6, .12], [.36, .34, .34], C.yellow, MAT(.3)); q.cone([0, .58, .33], [.12, .16, .1], C.orange, MAT(.6), rX(Math.PI / 2)); for (const s of [-1, 1]) { q.sph([s * .1, .66, .26], [.06, .07, .05], C.black, MAT(.9)); q.sph([s * .25, .3, -.02], [.12, .26, .34], X.gold, MAT(.3)); q.box([s * .1, .04, .04], [.07, .08, .16], C.orange, MAT(.5)); } }
  const FLAGS = [C.blue, C.yellow, C.red, C.green, C.white];
  const flag = (p, i) => W.box([p[0], p[1] - .2, p[2]], [.05 + .22 * Math.abs(Math.cos(i)), .38, .22], FLAGS[i % 5], MAT(.6, .15), rX(Math.sin(G.t * 3 + i) * .15));
  const feather = (p, i) => W.sph([p[0], p[1] - .16, p[2]], [.26, .42, .26], FEATHER[i % 5], MAT(.2, .25), rZ(Math.sin(G.t * 2 + i) * .3));
  const HANG = { xmas: bulb, lucia: (p, i) => bulb(p, i, X.flame), sport: flag, easter: feather };
  // over the way in to a lift: a pole on each side of the queue and a garland between them
  function gate(i, px) {
    const L = LIFTL[i], c = add([LIFTS[i].A[0], 0, LIFTS[i].A[1]], scl(L.dir, -5.2)), e = [-1, 1].map((s) => { const q = add(c, scl(L.perp, s * 3)); return [q[0], hAt(q[0], q[2]), q[2]]; }), y = Math.max(e[0][1], e[1][1]) + 3.3;
    for (const q of e) { const h = y - q[1] + .15; W.cyl([q[0], q[1] + h / 2, q[2]], [.13, h, .13], C.wood2, MAT(.5)); if (id === 'xmas' || id === 'lucia') W.cone([q[0], y + .45, q[2]], [.6, .8, .6], C.pine, MAT(.4)); else W.sph([q[0], y + .25, q[2]], [.34, .34, .34], id === 'sport' ? X.gold : C.yellow, MAT(.7)); }
    if (px > 5) string([e[0][0], y, e[0][2]], [e[1][0], y, e[1][2]], 9, .6, HANG[id]);
  }

  // ---------- hats ----------
  // k: the size function of the figure (game.js hatOn)
  function hat(u, h, k) {
    const y = 1.0, M = MAT(.35);
    if (h === 'santa') { u.cyl(k([0, y - .03, 0]), k([.42, .11, .42]), C.white, M); u.cone(k([0, y + .17, -.02]), k([.36, .4, .36]), X.santa, M, rX(-.2)); u.sph(k([0, y + .36, -.12]), k([.14, .14, .14]), C.white, M); }
    else if (h === 'lucia') { u.cyl(k([0, y - .02, 0]), k([.42, .08, .42]), C.green, M); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; u.cyl(k([Math.sin(a) * .16, y + .11, Math.cos(a) * .16]), k([.045, .2, .045]), C.white, M); u.sph(k([Math.sin(a) * .16, y + .26, Math.cos(a) * .16]), k([.07, .12, .07]), X.flame, MAT(.8, 3), I3, false); } }
    else if (h === 'star') { u.cone(k([0, y + .28, 0]), k([.34, .7, .34]), C.white, M); u.box(k([0, y + .2, .12]), k([.11, .11, .04]), X.gold, MAT(.9, .8), rZ(Math.PI / 4)); u.sph(k([0, y + .64, 0]), k([.09, .09, .09]), X.gold, MAT(.9, .8)); }
    else if (h === 'tinsel') { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; u.sph(k([Math.sin(a) * .18, y - .02, Math.cos(a) * .18]), k([.12, .1, .12]), i % 2 ? C.white : hex('#D9DEE6'), MAT(.95, .5)); } }
    else if (h === 'bunny') { for (const s of [-1, 1]) { u.sph(k([s * .1, y + .24, 0]), k([.13, .5, .09]), C.white, M, rZ(-s * .16)); u.sph(k([s * .1, y + .24, .035]), k([.07, .36, .05]), X.pink, M, rZ(-s * .16)); } }
    else if (h === 'scarf') { u.sph(k([0, .84, -.03]), k([.46, .42, .42]), C.red, M); for (const [a, b] of [[-.1, .1], [.12, .06], [0, -.12]]) u.sph(k([a, 1.02, b]), k([.08, .05, .08]), C.white, M); u.box(k([0, .56, .14]), k([.14, .08, .07]), C.red, M); }
    else return false;
    return true;
  }
  const WEAR = { xmas: ['santa', null, null, 'santa', null], lucia: ['star', null, 'tinsel', null, null], easter: ['bunny', null, 'scarf', null, null] };
  // what a guest wears now: their own things, with a hat for the season on some who have none (never kept, never sent)
  function dress(g) {
    if (!id || g.remote) return g.app;
    const lu = id === 'lucia' && g.state === 'event' && g.ev && g.ev.role === 'torch', w = lu ? (g.ev.k === 0 ? 'lucia' : g.ev.k % 3 ? 'tinsel' : 'star') : g.app.hat ? null : (WEAR[id] || [])[g.id % 5];
    if (!w) return g.app;
    if (!g.sw || g.sw.app !== g.app || g.sw.w !== w) g.sw = { app: g.app, w, a: Object.assign({}, g.app, { hat: w, head: 'hair', hair: g.app.hair || hex(['#6B4423', '#D9A85B', '#2B2320'][g.id % 3]) }, lu ? { jacket: X.gown, pants: X.gown } : w === 'santa' ? { jacket: X.santa } : {}) };
    return g.sw.a;
  }
  // the troll: lights or feathers on the little pine tree on its head (t), or a medal on its chest (b)
  function troll(t, b) {
    if (id === 'sport') { medal(b.sub([0, 1.75, 1.42], rX(-.25)), .75); return; }
    if (!id) return;
    for (let i = 0; i < 9; i++) { const a = i * 2.4, u = i / 9, r = .44 * (1 - u) + .08, p = [Math.sin(a) * r, .38 + u * .85, Math.cos(a) * r]; if (id === 'easter') t.sph(p, [.24, .18, .22], FEATHER[i % 5], MAT(.2, .25)); else if (id === 'lucia') { if (i % 2 === 0) candle(t, p, .55); } else t.sph(p, [.13, .13, .13], BULBS[i % 5], MAT(.8, G.night ? 2 : .6), I3, false); }
    if (id !== 'easter') t.box([0, 1.52, 0], [.24, .24, .07], X.gold, MAT(.8, 2), rZ(Math.PI / 4), false);
  }

  // ---------- in the night sky ----------
  // round the resort once, well over whatever is below (the heights along the way, smoothed)
  const CX = 33, CZ = 30, RX = 47, RZ = 45, N = 96, LAP = 62; let ys = null, fly = null, nightT = -1, passes = 0;
  function route() {
    const raw = []; for (let i = 0; i < N; i++) { const a = i / N * 6.283; let m = 0; for (const r of [-6, 0, 6]) m = Math.max(m, hAt(CX + Math.cos(a) * (RX + r), CZ + Math.sin(a) * (RZ + r))); raw.push(m); }
    const wide = raw.map((_, i) => { let m = 0; for (let k = -6; k <= 6; k++) m = Math.max(m, raw[(i + k + N) % N]); return m; });
    ys = wide.map((_, i) => { let s = 0; for (let k = -6; k <= 6; k++) s += wide[(i + k + N) % N]; return s / 13 + 7; });
  }
  function skyAt(u) {
    const a = (((u % 1) + 1) % 1) * N, i = Math.floor(a), y = mix(ys[i % N], ys[(i + 1) % N], a - i), q = a / N * 6.283;
    return { p: [CX + Math.cos(q) * RX, y + Math.sin(u * 40) * .5, CZ + Math.sin(q) * RZ], yaw: Math.atan2(-Math.sin(q) * RX, Math.cos(q) * RZ) };
  }
  const U0 = .16;   // (in over the village first)
  const where = (back = 0) => skyAt(U0 + (G.t - fly.t - back) / LAP - .12);
  function gift(p) {
    if (fly.done) return; fly.done = true;
    if (id === 'xmas') TOYS.give(3, tr('🎅 Ho ho ho! Santa dropped you a present!'), p); else TOYS.give(3, tr('🧹 The Easter witches dropped you some sweets!'), p);
    emit(id === 'xmas' ? 'jingle' : 'giggle', p); for (let i = 0; i < 3; i++) TOYS.puff([p[0], p[1] - i, p[2]], 12, 1, 2);
  }
  let jingleT = 0, dateT = 0, bangT = 0;
  function update(dt) {
    if ((dateT -= dt) <= 0) { dateT = 60; decide(); }   // (midnight may have come)
    if (hello && G.t > 9 && G.mode === 'iso') { hello = 0; toast(tr(HELLO[id])); }
    if (!id || G.dayS == null) { fly = null; return; }
    if (!G.night) { nightT = -1; passes = 0; fly = null; return; }
    nightT = nightT < 0 ? 0 : nightT + dt;
    // New Year: fireworks over the village, again and again
    if (newYear() && (bangT -= dt) <= 0) { if (passes === 0 && nightT < 5) toast(tr('🎆 Happy New Year!')); bangT = 14 + Math.random() * 10; TOYS.show([VC[0] + (Math.random() - .5) * 14, 0, VC[1] + 5 + Math.random() * 5], 6); }
    if (id !== 'xmas' && id !== 'easter') return;
    if (!ys) route();
    if (!fly && nightT > 6 + passes * 110) { fly = { t: G.t, done: false }; passes++; toast(tr(id === 'xmas' ? '🎅 Look up! Santa is flying over the resort!' : '🧹 Look up! The Easter witches are flying to Blåkulla!')); }
    if (!fly) return;
    if (G.t - fly.t > LAP) { fly = null; return; }
    const o = where();
    if ((jingleT -= dt) <= 0) { jingleT = id === 'xmas' ? 1.5 : 4; emit(id === 'xmas' ? 'jingle' : 'giggle', o.p); }
    const me = G.mode === 'fps' && G.sel ? G.sel : null;
    if (me && flat(me.pos, o.p) < 12) gift(me.pos);
  }
  function tap(x, y) {
    if (!fly) return false;
    for (const b of [0, .5, 1]) { const s = project(where(b).p); if (s[2] < 1 && Math.hypot(s[0] - x, s[1] - y) < 60) { gift(where().p); return true; } }
    return false;
  }
  const frame3 = (o, up = 0) => new Grp(o.p, m3mul(rY(o.yaw), rX(up)));
  function sleigh() {
    const M = MAT(.6), g = frame3(where(1.15));
    g.box([0, .5, 0], [1.4, .7, 2], X.santa, M); g.box([0, 1.05, -.85], [1.4, .9, .3], X.santa, M); g.box([0, .95, .1], [1.5, .12, 2.1], X.gold, MAT(.9, .4)); for (const s of [-1, 1]) { g.box([s * .6, .02, .1], [.1, .1, 2.7], X.gold, MAT(.9, .4)); g.box([s * .6, .26, 1.4], [.1, .5, .1], X.gold, MAT(.9, .4)); }
    g.sph([0, 1.5, -.6], [1.2, 1.3, 1.1], X.wood, MAT(.3)); present(g.sub([.2, 1.9, -.6], rY(.4)), 1, .5); present(g.sub([-.3, 1.95, -.4], rY(1)), 2, .4);
    const f = figure(g.at([0, .55, .25]), where(1.15).yaw, { pose: 'sit', jacket: X.santa, pants: X.santa, skin: SKIN[0], head: 'hair', hair: C.white, hat: 'santa', scale: 1.25, arms: [[-1.2, .1], [-2.7 + Math.sin(G.t * 6) * .3, .4]] }); f.u.sph([0, .78, .2], [.38, .42, .2], C.white, MAT(.3));
    let last = g.at([0, .8, 1.2]);
    for (let i = 0; i < 4; i++) {
      const o = where(.72 - i * .24), q = frame3(o, Math.sin(G.t * 7 + i) * .1), D = X.deer, run = Math.sin(G.t * 9 + i * 1.6);
      q.box([0, .75, 0], [.5, .55, 1.2], D, M); q.box([0, 1.2, .62], [.28, .7, .3], D, M, rX(.4)); q.box([0, 1.55, .85], [.34, .34, .56], D, M); q.sph([0, 1.52, 1.16], [.2, .2, .2], i === 3 ? C.red : C.black, MAT(.8, i === 3 ? 3 : 0), I3, false);
      for (const s of [-1, 1]) { q.beam([s * .1, 1.72, .75], [s * .36, 2.2, .6], .07, X.wood, M, 'cyl'); q.beam([s * .25, 1.98, .67], [s * .2, 2.25, .85], .06, X.wood, M, 'cyl'); q.box([s * .16, .3, .45], [.14, .6, .14], D, M, rX(run * .7)); q.box([s * .16, .3, -.45], [.14, .6, .14], D, M, rX(-run * .7)); }
      q.box([0, .85, .3], [.54, .4, .14], C.red, M); const c = q.at([0, .9, .2]); wbeam(last, c, .04, X.gold, MAT(.8, .5), 'cyl'); last = c;
    }
    sparks(1.6, X.gold);
  }
  function witches() {
    for (let i = 0; i < 3; i++) {
      const o = where(i * .5), g = new Grp([o.p[0], o.p[1] + Math.sin(G.t * 2 + i * 2) * .5, o.p[2]], m3mul(rY(o.yaw), rX(-.08 + Math.sin(G.t * 1.7 + i) * .08))), c = [C.azure, X.purple, C.green][i];
      g.beam([0, .3, -1.3], [0, .5, 1.6], .12, X.wood, MAT(.4), 'cyl'); g.cone([0, .24, -1.6], [.5, .9, .5], X.bunD, MAT(.2), rX(Math.PI / 2 - .07));
      figure(g.at([0, -.02, 0]), o.yaw, { pose: 'sit', jacket: c, pants: C.red, skin: SKIN[0], head: 'hair', hair: X.bunD, hat: 'scarf', scale: 1.1, arms: [[-1.1, .05], [-1.1, .05]] });
      if (i === 0) { g.sph([0, .75, -.75], [.34, .4, .5], C.black, MAT(.5)); g.sph([0, 1.08, -.6], [.32, .3, .3], C.black, MAT(.5)); for (const s of [-1, 1]) { g.cone([s * .1, 1.26, -.6], [.1, .16, .08], C.black, MAT(.5)); g.sph([s * .07, 1.1, -.46], [.07, .08, .04], C.yellow, MAT(.9, 2), I3, false); } }
      else { g.cyl([0, .1, -.95], [.36, .34, .36], hex('#C77B3A'), MAT(.9)); g.sph([0, .3, -.95], [.12, .1, .12], C.white, MAT(.5)); }   // (the coffee pot)
    }
    sparks(1.7, X.purple);
  }
  function sparks(from, c) { for (let i = 0; i < 16; i++) { const o = where(from + i * .09), s = .22 * (1 - i / 16) * (.6 + .4 * Math.sin(G.t * 12 + i * 2)); W.box([o.p[0] + Math.sin(i * 7) * .4, o.p[1] + .3 + Math.cos(i * 5) * .4, o.p[2] + Math.sin(i * 3) * .4], [s, s, s], i % 3 ? c : C.white, MAT(.8, 2.6), rZ(G.t * 4 + i), false); } }

  function draw(cam) {
    if (!id) return;
    const VW = viewOf(cam), scale = (p) => VW.k / Math.max(1, len(sub(p, cam.pos)));
    const vc = [VC[0], hAt(VC[0], VC[1]) + 3, VC[1]], px = scale(vc);
    // (something the children built there stays; then the season's is left out)
    if (px > 1.5 && sphereIn(VW.P, vc, 7) && !TOYS.state.items.some((t) => Math.hypot(t.p[0] - VC[0], t.p[2] - VC[1]) < 3.2)) centre(px);
    LIFTS.forEach((l, i) => { const a = [l.A[0], hAt(l.A[0], l.A[1]) + 2, l.A[1]], k = scale(a); if (k > 2 && sphereIn(VW.P, a, 8)) gate(i, k); });
    if (fly && sphereIn(VW.P, where().p, 9)) { if (id === 'xmas') sleigh(); else witches(); }
  }

  addEventListener('DOMContentLoaded', () => { const el = document.getElementById('season'); if (!el) return; el.value = choice; el.addEventListener('change', () => choose(el.value)); });
  return { update, draw, tap, dress, hat, troll, choose, byDate, easter, get id() { return id; }, get choice() { return choice; }, get flying() { return fly ? where() : null; } };
})();
