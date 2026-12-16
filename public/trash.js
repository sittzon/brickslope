// Brickslope litter: some guests drop rubbish, and someone has to pick it up.
//   litter    now and then a guest drops a can, a cup, a wrapper, a banana skin or a bottle: waiting in a lift queue,
//             at the cocoa stand or the bonfire, on a train platform, or (now and then) from a chair, so it lands on
//             the slope under the lift
//   you       ride a skier (or walk) up to it and press 🗑️ to pick it up; you can carry a few. Take them to a green
//             bin (by the lodge, the ski school and every lift) and press 🗑️ again: a star for each, and the guests
//             around are pleased
//   janitor   Jansson waits by the bin beside the lodge's terrace. Litter nobody has picked up for a while, Jansson walks out to, picks
//             up (and anything else old nearby), takes to the nearest bin, and goes back
// Each device has its own litter and janitor, like its own guests.
// Classic script, loaded after skischool.js: it uses the game's globals (G, W, Grp, hAt, figure, ...).
// game.js calls TRASH.update(dt), .draw(cam), .tap(x, y) and .nearby(g).
'use strict';
const TRASH = (() => {
  const R = mulberry32(9090), rr = (a, b) => a + (b - a) * R();
  const KINDS = ['can', 'cup', 'wrap', 'banana', 'bottle'];
  const NAME = { can: 'can', cup: 'cup', wrap: 'wrapper', banana: 'banana skin', bottle: 'bottle' };
  const OLD = 75, MAX = 12, CARRY = 5;
  const COL = { can: hex('#E11D48'), cup: hex('#F8FAFC'), lid: hex('#7C4A2D'), wrap: hex('#FACC15'), wrap2: hex('#A855F7'), banana: hex('#FDE047'), bottle: hex('#16A34A'),
    bin: hex('#15803D'), binD: hex('#14532D'), suit: hex('#2F855A'), suitD: hex('#1E5B3D'), hat: hex('#F97316'), bag: hex('#1F2937') };
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const items = [], flying = [];
  let bins = null, carry = [], tick = 0, J = null, told = false;

  // the bins: by the lodge, at the ski school and beside every lift's queue (on this world's snow)
  function binsOf() {
    if (bins) return bins;
    const b = [[59.6, 61.0], [35.0, 64.2]];
    for (const lf of G.lifts) { const p = add(lf.qb, add(scl(lf.L.perp, 3.0), scl(lf.L.dir, 0.6))); b.push([p[0], p[2]]); }
    bins = b.map(([x, z]) => [x, hAt(x, z), z]);
    return bins;
  }
  const okHere = (p) => inFine(Math.floor(p[0]), Math.floor(p[2])) && (G.world !== 'isle' || isleIn(p[0], p[2], 2));
  function nearestBin(p) { let best = null, bd = 1e9; for (const b of binsOf()) { if (!okHere(b)) continue; const d = flat(b, p); if (d < bd) { bd = d; best = b; } } return best; }

  // a guest drops something: it falls from their hand (or the chair) to the snow
  function drop(g, high) {
    const s = rr(-1, 1) > 0 ? 1 : -1, x = g.pos[0] + Math.cos(g.yaw) * 0.5 * s + rr(-0.3, 0.3), z = g.pos[2] - Math.sin(g.yaw) * 0.5 * s + rr(-0.3, 0.3);
    if (!okHere([x, 0, z])) return;
    items.push({ kind: KINDS[Math.floor(R() * KINDS.length)], p: [x, g.pos[1] + (high ? 0.4 : 1.0), z], vy: 0, yaw: R() * 6.28, t0: G.t, down: false, j: false });
    g.litT = G.t;
  }

  function update(dt) {
    // dropping: a look once a second
    if ((tick += dt) >= 1) {
      tick -= 1;
      const live = items.length;
      if (live < MAX) for (const g of G.guests) {
        if (g.ctrl || g.remote || g.hiding || g.id >= G.crowd || (g.litT && G.t - g.litT < 300)) continue;
        let p = 0;
        if (g.state === 'queue' && g.ready) p = 1 / 1800;
        else if (g.state === 'toy' && g.toy && g.toy.phase !== 'walk') p = 1 / 400;
        else if (g.state === 'platform') p = 1 / 1500;
        else if (g.state === 'lift' && g.chair && G.lifts[g.lift || 0].T.kind === 'chair') p = 1 / 4000;
        if (G.night) p *= 0.5;
        if (p && R() < p) { drop(g, g.state === 'lift'); if (items.length >= MAX) break; }
      }
    }
    // falling to the snow
    for (const it of items) {
      if (it.down) continue;
      const gy = hAt(it.p[0], it.p[2]) + 0.06;
      it.vy -= 9.8 * dt; it.p[1] += it.vy * dt; it.yaw += dt * 6;
      if (it.p[1] <= gy) { it.p[1] = gy; it.down = true; }
    }
    // thrown into a bin: a little arc, then gone
    for (let i = flying.length - 1; i >= 0; i--) { const f = flying[i]; f.t += dt; if (f.t >= f.T) flying.splice(i, 1); }
    janitor(dt);
  }

  // ---------- the player ----------
  function nearby(g) {
    if (g.state !== 'player') return null;
    if (carry.length) {
      const b = nearestBin(g.pos);
      if (b && flat(b, g.pos) < 3) return { type: 'trash', label: tr('🗑️ Throw it in the bin'), run: () => binIt(g, b) };
    }
    if (carry.length >= CARRY) return null;
    let best = null, bd = 2.4;
    for (const it of items) { if (!it.down || it.j) continue; const d = flat(it.p, g.pos); if (d < bd) { bd = d; best = it; } }
    if (!best) return null;
    return { type: 'trash', label: tr('🗑️ Pick up the {what}', { what: tr(NAME[best.kind]) }), run: () => pick(g, best) };
  }
  function pick(g, it) {
    const i = items.indexOf(it);
    if (i < 0) return;
    items.splice(i, 1); carry.push(it.kind);
    emit('place', it.p);
    if (!told) { told = true; toast(tr('🗑️ Got it! Now find a green bin.')); }
    else toast(tr('🗑️ {n} to throw away', { n: carry.length }));
  }
  function binIt(g, b) {
    const n = carry.length;
    const from = G.selHands && G.selHands[1] ? G.selHands[1] : add(g.pos, [0, 1, 0]);
    carry.forEach((k, i) => flying.push({ kind: k, a: [...from], b: [b[0], b[1] + 1.0, b[2]], t: -i * 0.12, T: 0.55 }));
    carry = [];
    WISHES.note('trash', n); TOYS.give(n, tr('Thanks for keeping the mountain clean!'), b);
    for (const o of G.guests) if (!o.ctrl && o.state !== 'inside' && flat(o.pos, g.pos) < 9) feel(o, '👍');
  }

  // ---------- Jansson the janitor ----------
  function janitor(dt) {
    if (!J) { const h = [60.7, hAt(60.7, 61.9), 61.9]; J = { home: h, pos: [...h], yaw: 0, st: 'home', t: 0, load: [], it: null, sp: 'wait' }; }
    const oldest = (near, r) => { let best = null, bd = r; for (const it of items) { if (!it.down || it.j || G.t - it.t0 < OLD) continue; const d = flat(it.p, near); if (d < bd) { bd = d; best = it; } } return best; };
    const go = (it) => { it.j = true; J.it = it; J.st = 'go'; };
    J.sp = 'walk';
    switch (J.st) {
      case 'home': {
        J.sp = 'wait';
        if (flat(J.pos, J.home) > 0.3) { stepTo(J, J.home, 2.2, dt); J.sp = 'walk'; break; }
        J.yaw = angLerp(J.yaw, 0, Math.min(1, dt * 3));
        const it = oldest(J.pos, 1e9);
        if (it) go(it);
        break;
      }
      case 'go': {
        const it = J.it;
        if (!items.includes(it)) { J.it = null; feel(J, '👍'); J.st = J.load.length ? 'bin' : 'home'; break; }   // you got there first
        if (stepTo(J, it.p, 2.8, dt)) { J.st = 'pick'; J.t = 0.9; }
        break;
      }
      case 'pick': {
        J.sp = 'pick';
        if ((J.t -= dt) > 0) break;
        const i = items.indexOf(J.it);
        if (i >= 0) { items.splice(i, 1); J.load.push(J.it.kind); emit('place', J.it.p); }
        J.it = null;
        const next = oldest(J.pos, 20);
        if (next && J.load.length < 6) go(next); else J.st = 'bin';
        break;
      }
      case 'bin': {
        const b = nearestBin(J.pos);
        if (!b) { J.load = []; J.st = 'home'; break; }
        if (stepTo(J, [b[0] + 0.9, b[1], b[2]], 2.8, dt)) {
          J.load.forEach((k, i) => flying.push({ kind: k, a: add(J.pos, [0, 1.1, 0]), b: [b[0], b[1] + 1.0, b[2]], t: -i * 0.12, T: 0.5 }));
          J.load = []; J.st = 'throw'; J.t = 0.7;
        }
        break;
      }
      case 'throw': {
        J.sp = 'throw';
        if ((J.t -= dt) > 0) break;
        const next = oldest(J.pos, 1e9);
        if (next) go(next); else J.st = 'home';
        break;
      }
    }
    if (J.mood && (J.mood.t -= dt) <= 0) J.mood = null;
  }

  // ---------- drawing ----------
  function piece(kind, p, yaw, s = 1) {
    const g = new Grp(p, rY(yaw));
    if (kind === 'can') { g.cyl([0, 0.07 * s, 0], [0.15 * s, 0.26 * s, 0.15 * s], COL.can, MAT(0.9, 0.2), rZ(Math.PI / 2)); g.cyl([0.13 * s, 0.07 * s, 0], [0.15 * s, 0.02 * s, 0.15 * s], C.metal, MAT(0.9), rZ(Math.PI / 2)); }
    else if (kind === 'cup') { g.cyl([0, 0.08 * s, 0], [0.18 * s, 0.24 * s, 0.18 * s], COL.cup, MAT(0.6), rZ(1.3)); g.cyl([0.12 * s, 0.1 * s, 0], [0.19 * s, 0.03 * s, 0.19 * s], COL.lid, MAT(0.6), rZ(1.3)); }
    else if (kind === 'wrap') { g.box([0, 0.03 * s, 0], [0.32 * s, 0.05 * s, 0.2 * s], COL.wrap, MAT(0.9, 0.2)); g.box([0.05 * s, 0.06 * s, 0], [0.14 * s, 0.02 * s, 0.21 * s], COL.wrap2, MAT(0.9)); }
    else if (kind === 'banana') { for (let i = -1; i <= 1; i++) g.box([i * 0.11 * s, 0.04 * s + Math.abs(i) * 0.03 * s, Math.abs(i) * -0.05 * s], [0.12 * s, 0.07 * s, 0.08 * s], COL.banana, MAT(0.7, 0.15), rY(i * 0.5)); }
    else { g.cyl([0, 0.07 * s, 0], [0.13 * s, 0.32 * s, 0.13 * s], COL.bottle, MAT(1, 0.15, 3), rZ(Math.PI / 2)); g.cyl([0.2 * s, 0.07 * s, 0], [0.06 * s, 0.1 * s, 0.06 * s], COL.bottle, MAT(1, 0.15, 3), rZ(Math.PI / 2)); }
  }
  function draw(cam) {
    const VW = viewOf(cam);
    for (const b of binsOf()) {
      if (!okHere(b) || !sphereIn(VW.P, [b[0], b[1] + 0.5, b[2]], 1)) continue;
      W.cyl([b[0], b[1] + 0.45, b[2]], [0.62, 0.9, 0.62], COL.bin, MAT(0.7));
      W.cyl([b[0], b[1] + 0.94, b[2]], [0.68, 0.08, 0.68], COL.binD, MAT(0.7));
      W.box([b[0], b[1] + 0.55, b[2]], [0.64, 0.1, 0.64], C.white, MAT(0.6));
    }
    // litter: a little bigger than life, so it can be seen from the overview
    for (const it of items) { if (!sphereIn(VW.P, it.p, 0.5)) continue; piece(it.kind, it.p, it.yaw, 1.4); }
    for (const f of flying) {
      if (f.t < 0) continue;
      const u = f.t / f.T, p = vmix(f.a, f.b, u);
      p[1] += Math.sin(u * Math.PI) * 1.2;
      piece(f.kind, p, u * 9, 1.2);
    }
    // what you carry: in your hand (behind the skier), or in front of you (through your own eyes)
    const g = G.sel;
    if (carry.length && g && G.mode === 'fps') {
      let at;
      if (G.vk < 0.5) {
        const E = eyeOf(g), look = [Math.sin(E.yaw) * Math.cos(E.pitch), Math.sin(E.pitch), Math.cos(E.yaw) * Math.cos(E.pitch)];
        const right = norm(cross(look, [0, 1, 0])), down = norm(cross(look, right));
        at = add(E.eye, add(scl(look, 0.7), add(scl(right, 0.3), scl(down, 0.32))));
      } else at = G.selHands && G.selHands[1] ? add(G.selHands[1], [0, -0.12, 0]) : add(g.pos, [0, 0.9, 0]);
      if (carry.length > 1) W.sph(add(at, [0, -0.12, 0]), [0.34, 0.4, 0.34], COL.bag, MAT(0.9, 0, 3));
      else piece(carry[0], add(at, [0, -0.08, 0]), g.yaw, 1);
    }
    // Jansson
    if (J && sphereIn(VW.P, [J.pos[0], J.pos[1] + 1, J.pos[2]], 1.6)) {
      const walk = J.sp === 'walk', sw = walk ? Math.sin(G.t * 7) * 0.5 : 0;
      const p = add(J.pos, [0, walk ? Math.abs(Math.sin(G.t * 7)) * 0.05 : 0, 0]);
      const arms = J.sp === 'pick' ? [[-1.2, 0.1], [-1.2, 0.1]] : J.sp === 'throw' ? [[-2.6, 0.2], [0.05, 0.08]] : J.sp === 'wait' ? [[-0.6 + Math.sin(G.t * 3) * 0.25, 0.1], [0.05, 0.08]] : [[sw, 0.08], [-sw, 0.08]];
      const fr = figure(p, J.yaw, { pose: J.sp === 'pick' ? 'kneel' : 'stand', jacket: COL.suit, pants: COL.suitD, head: 'beanie', beanie: COL.hat, skin: SKIN[1], glove: COL.hat, stripe: C.yellow, arms });
      const h = fr.hands[1];
      // a litter picker in one hand (a broom while waiting), and a bag when carrying
      if (J.sp === 'wait') { wbeam(h, [p[0] + Math.sin(J.yaw) * 0.5, p[1] + 0.05, p[2] + Math.cos(J.yaw) * 0.5], 0.05, C.wood, MAT(0.5), 'cyl'); W.box([p[0] + Math.sin(J.yaw) * 0.55, p[1] + 0.06, p[2] + Math.cos(J.yaw) * 0.55], [0.4, 0.1, 0.16], C.yellow, MAT(0.5), rY(J.yaw + Math.PI / 2)); }
      else wbeam(h, add(h, [Math.sin(J.yaw) * 0.3, -0.9, Math.cos(J.yaw) * 0.3]), 0.035, C.metal, MAT(0.9), 'cyl');
      if (J.load.length) W.sph(add(fr.hands[0], [0, -0.22, 0]), [0.34, 0.42, 0.34], COL.bag, MAT(0.9, 0, 3));
      if (G.night) { const f = [Math.sin(J.yaw), 0, Math.cos(J.yaw)]; W.box(add(J.pos, add(scl(f, 0.2), [0, J.sp === 'pick' ? 1.1 : 1.3, 0])), [0.16, 0.1, 0.08], C.warm, MAT(0.6, 2.4), rY(J.yaw), false); }
    }
  }

  // tapping litter or Jansson in the overview: a word about them
  function tap(x, y) {
    const near = (p, r) => { const s = project(p); return s[2] <= 1 && Math.hypot(s[0] - x, s[1] - y) < r; };
    if (J && near(add(J.pos, [0, 1, 0]), 30)) { toast(tr('🧹 Jansson the janitor picks up the litter nobody else does.')); return true; }
    for (const it of items) if (near(it.p, 24)) { toast(tr('🗑️ Litter! Ride a skier over here and pick it up.')); return true; }
    return false;
  }

  return { update, draw, tap, nearby, get items() { return items; }, get carry() { return carry; }, get janitor() { return J; } };
})();
