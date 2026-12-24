// Brickslope snowballs: a snowball fight wherever you are.
//   you       riding (on skis, on foot or on a sled): tap the snow (or F, or X on a gamepad) to throw one where you
//             tapped; tap a guest and it flies at them. A hit guest laughs, and one on foot throws back, two or three
//             times; others standing near may join in against you. A star for a guest hit (once a minute each)
//   guests    now and then two guests standing near each other start a little fight of their own
//   friends   playing together, snowballs fly on every device: hit a friend's skier and they see a splat
// Snow on your screen when you are hit. Classic script, loaded after sleds.js: it uses the game's globals.
// game.js calls SNOWBALLS.update(dt), .draw(cam), .throwAt(x, y) (a tap while riding) and .throwAhead().
'use strict';
const SNOWBALLS = (() => {
  const R = mulberry32(5150), rr = (a, b) => a + (b - a) * R();
  const balls = [], fights = [];
  let coolT = 0, ambientT = 40, starT = 0, told = false;
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const body = (g) => [g.pos[0], g.pos[1] + 0.95 + (g.jy || 0), g.pos[2]];
  // who can be hit and who can throw back: guests out on the snow, not riding a lift or a train or indoors
  const OUT = ['ski', 'queue', 'toQueue', 'toLodge', 'toPiste', 'toy', 'idle', 'platform', 'toTrain', 'player', 'school', 'toSchool', 'sled', 'fallen', 'scripted', 'regroup', 'lost', 'tag', 'event'];
  const FOOT = ['queue', 'toQueue', 'toLodge', 'toPiste', 'toy', 'idle', 'platform', 'toTrain', 'sled', 'regroup'];
  const canHit = (g) => OUT.includes(g.state) && !g.hiding;
  const onFoot = (g) => FOOT.includes(g.state) && !g.ctrl && !g.remote && !g.hiding;

  // the velocity that lands a ball from a at b (a flat-ish arc, faster for further)
  function aimV(a, b, spread = 0) {
    const dx = b[0] - a[0], dz = b[2] - a[2], d = Math.hypot(dx, dz), t = clamp(d / 15, 0.25, 1.4);
    const ex = (R() - 0.5) * spread, ez = (R() - 0.5) * spread;
    return [(dx + ex) / t, (b[1] - a[1]) / t + 0.5 * 9.8 * t, (dz + ez) / t];
  }
  function launch(p, v, by, owner) { balls.push({ p: [...p], v: [...v], by, owner, t: 0 }); }
  // the throwing hand: a little ahead, to the right and above the head
  const handOf = (g) => [g.pos[0] + Math.sin(g.yaw) * 0.35 - Math.cos(g.yaw) * 0.25, g.pos[1] + 1.55 + (g.jy || 0) - (g.sled && g.sled.sit ? 0.45 : 0), g.pos[2] + Math.cos(g.yaw) * 0.35 + Math.sin(g.yaw) * 0.25];

  // ---------- the player ----------
  function mine(v) {
    const g = G.sel;
    if (!g || G.mode !== 'fps' || g.state !== 'player' || coolT > 0) return false;
    coolT = 0.45; G.pl.throwT = G.t + 0.35;
    const p = handOf(g);
    launch(p, v, g, 'me');
    NET.snowball && NET.snowball(p, v);
    emit('whoosh', p);
    if (!told) { told = true; toast(tr('❄️ Snowball! Hit a guest for a star.')); }
    return true;
  }
  // a tap while riding: at the guest tapped, else that way over the snow
  function throwAt(x, y) {
    const g = G.sel;
    if (!g || G.mode !== 'fps' || g.state !== 'player') return false;
    let best = null, bd = 60;
    for (const o of G.guests) {
      if (o === g || !canHit(o) || flat(o.pos, g.pos) > 30) continue;
      const s = project(body(o)); if (s[2] > 1) continue;
      const d = Math.hypot(s[0] - x, s[1] - y); if (d < bd) { bd = d; best = o; }
    }
    const from = handOf(g);
    if (best) {
      return mine(aimV(from, body(best)));
    }
    const E = viewEye(g), hf = Math.tan(((innerWidth < innerHeight ? 80 : 66) * Math.PI / 180) / 2) * innerWidth / innerHeight;
    const yaw = E.yaw - Math.atan((x / innerWidth - 0.5) * 2 * hf), up = clamp(0.5 - (y / innerHeight - 0.5) * 1.6, -0.2, 1.1);
    return mine([Math.sin(yaw) * 14, 3.5 + up * 6, Math.cos(yaw) * 14]);
  }
  function throwAhead() {
    const g = G.sel;
    if (!g) return false;
    const yaw = g.yaw + (G.pl.lookYaw || 0);
    return mine([Math.sin(yaw) * 14 + (G.pl.v || 0) * Math.sin(g.yaw), 6, Math.cos(yaw) * 14 + (G.pl.v || 0) * Math.cos(g.yaw)]);
  }
  // a friend's snowball (net.js): flies here too
  function foreign(p, v, slot, id) { launch(p, v, null, { slot, id }); }

  // ---------- hits ----------
  function splatMe(who) {
    const el = $('splat');
    if (el) {
      el.innerHTML = '';
      for (let i = 0; i < 4; i++) {
        const b = document.createElement('i'), s = 90 + R() * 160;
        b.style.cssText = `left:${10 + R() * 70}%;top:${10 + R() * 60}%;width:${s}px;height:${s * (0.7 + R() * 0.5)}px`;
        el.appendChild(b);
      }
      el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    }
    emit('splat', G.sel && G.sel.pos);
    toast(who ? tr('😆 {who} got you!', { who }) : tr('😆 Got you!'));
  }
  function hit(b, o) {
    emit('splat', o.pos);
    if (!(o === G.sel && o.ctrl)) TOYS.puff(body(o), 10, 0.8, 1.2);   // (on you: snow on the screen instead)
    if (o === G.sel && o.ctrl) { splatMe(b.owner === 'me' ? null : b.owner && b.owner.slot != null ? NET.animal(b.owner.slot) : b.by && b.by.name); return; }
    if (o.remote) { if (b.owner === 'me') toast(tr('❄️ You got {friend}!', { friend: o.remote.animal })); return; }
    feel(o, R() < 0.5 ? '😆' : '😮');
    if (b.owner !== 'me') { if (b.by && b.by !== o && onFoot(o) && R() < 0.5) fightBack(o, b.by, 1); return; }
    // your hit: a star now and then, and a fight back from anyone on foot
    WISHES.note('snowball');
    if (G.t - (o.snowT || -1e9) > 60 && G.t - starT > 2.5) { o.snowT = G.t; starT = G.t; TOYS.give(1, tr('❄️ Bullseye!'), o.pos); }
    if (onFoot(o)) {
      fightBack(o, G.sel, 2 + Math.floor(R() * 2));
      for (const n of G.guests) if (n !== o && onFoot(n) && flat(n.pos, o.pos) < 9 && R() < 0.3 && !fights.some((f) => f.g === n)) fightBack(n, G.sel, 1 + Math.floor(R() * 2));
    } else if (o.state === 'ski' || o.state === 'school') o.waveT = 0;
  }
  function fightBack(g, at, n) {
    const f = fights.find((q) => q.g === g);
    if (f) { f.n = Math.max(f.n, n); f.at = at; return; }
    fights.push({ g, at, n, t: rr(0.6, 1.2) });
  }

  function update(dt) {
    coolT -= dt;
    // the guests' own fights: throw, wait, throw again
    for (let i = fights.length - 1; i >= 0; i--) {
      const f = fights[i], g = f.g, at = f.at;
      if (!onFoot(g) || !at || !canHit(at) || flat(g.pos, at.pos) > 18) { fights.splice(i, 1); continue; }
      g.yaw = angLerp(g.yaw, Math.atan2(at.pos[0] - g.pos[0], at.pos[2] - g.pos[2]), Math.min(1, dt * 8));
      if ((f.t -= dt) > 0) continue;
      const from = handOf(g);
      launch(from, aimV(from, body(at), 2.2), g, 'guest');
      g.throwT = G.t + 0.35;
      if (--f.n <= 0) fights.splice(i, 1); else f.t = rr(0.9, 1.6);
    }
    // now and then two guests near each other start one of their own (by day, near the camera)
    if ((ambientT -= dt) <= 0) {
      ambientT = rr(35, 70);
      if (!G.night) {
        const c = G.mode === 'iso' ? G.iso.target : G.sel ? G.sel.pos : null;
        const near = G.guests.filter((g) => onFoot(g) && c && flat(g.pos, c) < 40);
        for (const a of near) {
          const b = near.find((o) => o !== a && flat(o.pos, a.pos) > 2.5 && flat(o.pos, a.pos) < 8);
          if (b) { fightBack(a, b, 2 + Math.floor(R() * 2)); fightBack(b, a, 2); fights[fights.length - 1].t += 0.8; break; }
        }
      }
    }
    // the balls: gravity, then whatever they meet first
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      b.t += dt;
      let gone = b.t > 4;
      for (let s = 0; s < 3 && !gone; s++) {
        const h = dt / 3;
        b.v[1] -= 9.8 * h;
        b.p = add(b.p, scl(b.v, h));
        // a guest (not the thrower, and not just yet your own skier with your own ball)
        for (const o of G.guests) {
          if (o === b.by || !canHit(o) || Math.abs(o.pos[0] - b.p[0]) > 1 || Math.abs(o.pos[2] - b.p[2]) > 1) continue;
          if (b.owner === 'me' && o === G.sel) continue;
          if (b.owner && b.owner.slot != null && o.remote && o.remote.id === b.owner.id) continue;
          const c = body(o);
          if (Math.hypot(c[0] - b.p[0], (c[1] - b.p[1]) * 0.6, c[2] - b.p[2]) < 0.6) { hit(b, o); gone = true; break; }
        }
        if (gone) break;
        // a snowman waves; a tree or the snow: a puff
        for (const t of TOYS.items) if (t.kind === 'snowman' && flat(t.p, b.p) < 0.8 && b.p[1] - t.p[1] < 2.2) { t.waveT = 2.5; TOYS.puff(b.p, 8, 0.6, 1); emit('splat', b.p); gone = true; break; }
        if (gone || TROLL.ball(b.p)) { gone = true; break; }
        const gy = hAt(b.p[0], b.p[2]);
        if (b.p[1] <= gy + 0.1 || (b.p[1] < gy + 2.5 && treeHit(b.p[0], b.p[2]))) { TOYS.puff([b.p[0], Math.max(gy, b.p[1]), b.p[2]], 6, 0.5, 0.8); gone = true; }
      }
      if (gone) balls.splice(i, 1);
    }
  }

  function draw(cam) {
    const VW = viewOf(cam);
    for (const b of balls) if (sphereIn(VW.P, b.p, 0.3)) W.sph(b.p, [0.24, 0.24, 0.24], C.white, MAT(0.15, 0.25), I3, false);
  }

  return { update, draw, throwAt, throwAhead, foreign, get balls() { return balls; }, get fights() { return fights; } };
})();
