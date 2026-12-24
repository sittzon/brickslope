// Brickslope: driving the resort's vehicles yourself, as riding a guest's skis does for skiing.
//   the helicopter   (patrol.js) flies: the stick forward and back and turns, ⬆️ / ⬇️ up and down
//   a snowcat        (snow.js) grooms any run it drives over; the button honks
//   a snowmobile     (patrol.js) helps fallen guests up; one on its sled goes to the patrol hut
//   a train          (game.js) rolls along its rails: Go and Stop; at a platform the passengers get off and on
// Each vehicle is an adapter: { obj, ui: { push, pull, keys }, hello, take(), release(), pos(), yaw(), cockpit(),
// chase: { D, up, a, look }, chaseEye()?, abort()?, by()? (the friend driving it), net()? (what net.js sends), step(dt, input)?, action()?, hud()?, sound?, follow? }. DRIVE.start(adapter) hands the
// player the controls (G.mode 'drive', the camera gliding in as for skiing; G.vk picks third person or the cockpit),
// Back or Esc hands it back (G.mode 'dleave', the camera gliding out) and its own driver takes over again.
// So do two minutes without a touch.
// Classic script, loaded after patrol.js; game.js calls DRIVE.update(dt), DRIVE.eye(), DRIVE.action(), DRIVE.hud().
'use strict';
const DRIVE = (() => {
  let V = null, world = null, soundT = 0;
  const S = { chYaw: null, lift: 0 };
  const on = () => G.mode === 'drive';
  const busy = () => !!V && (G.mode === 'drive' || G.mode === 'dleave');
  // a driver who has touched nothing for IDLE_S (gone from the screen, the page left open) gets out, and the vehicle
  // goes back to its own driver, for the others too
  const IDLE_S = 120;
  let actT = 0;
  const act = () => { actT = performance.now(); };
  for (const ev of ['keydown', 'pointerdown', 'wheel']) addEventListener(ev, act, { capture: true, passive: true });

  // the controls, the same for every vehicle: turn (+ left), go (+ forward), up (⬆️, Go, Space, RT), down (⬇️, Stop,
  // Shift, LT)
  function input() {
    const K = G.keys, P = G.pl;
    return {
      turn: clamp((K.ArrowLeft || K.KeyA ? 1 : 0) - (K.ArrowRight || K.KeyD ? 1 : 0) - (P.joyX || 0) - (P.padX || 0), -1, 1),
      go: clamp((K.ArrowUp || K.KeyW ? 1 : 0) - (K.ArrowDown || K.KeyS ? 1 : 0) - (P.joyY || 0) - (P.padY || 0), -1, 1),
      up: Math.max(K.Space || K.KeyR || K.PageUp || P.btnPush ? 1 : 0, P.padUp || 0),
      down: Math.max(K.ShiftLeft || K.ShiftRight || K.KeyF || K.PageDown || P.btnBrake ? 1 : 0, P.padDown || 0),
    };
  }

  function start(v) {
    if (G.mode !== 'iso' || !v) return;
    const by = v.by && v.by(); if (by) { toast(tr('🎮 {friend} is driving it!', { friend: by })); return; }   // (a friend has it)
    V = v; world = G.world; v.take(); act();
    S.chYaw = v.yaw(); S.lift = 0; Object.assign(G.pl, { lookYaw: 0, lookPitch: 0, joyX: 0, joyY: 0 });
    G.iso.fly = null; G.iso.follow = null; G.mode = 'drive'; G.k = 0; soundT = 0;
    $('card').hidden = true; driveControls(true, v.ui);
    if (v.hello) toast(tr(v.hello));
  }
  function stop() {
    if (!on()) return;
    V.release(); driveControls(false);
    const p = V.pos();
    G.mode = 'dleave'; G.iso.fly = null; G.iso.target = [p[0], hAt(p[0], p[2]), p[2]]; G.iso.follow = V.follow || null;
    G.iso.halfGoal = G.iso.halfH = Math.min(G.iso.halfGoal, 18);
  }
  // (the world changed under it: straight back to the map; a vehicle the new world keeps, a train, let go of)
  function abort() { if (!busy()) return; if (on()) driveControls(false); if (V.abort) V.abort(); V = null; G.mode = 'iso'; G.k = 0; }

  function update(dt) {
    if (!V) return;
    if (world !== G.world) return abort();
    if (on()) {
      const inp = input();
      if (inp.turn || inp.go || inp.up || inp.down || G.pl.dragging) act();
      if (performance.now() - actT > IDLE_S * 1000) { stop(); toast(tr('💤 Away a while: out of the vehicle')); return; }
      if (V.step) V.step(dt, inp);
      if (!G.pl.dragging) { G.pl.lookYaw *= Math.pow(0.4, dt); G.pl.lookPitch *= Math.pow(0.4, dt); }
      if (V.sound && (soundT -= dt) <= 0) { const s = V.sound(); soundT = s ? s[1] : 0.5; if (s) emit(s[0], V.pos()); }
    }
    if (busy()) {
      const want = V.yaw() + G.pl.lookYaw; S.chYaw = S.chYaw == null ? want : angLerp(S.chYaw, want, 1 - Math.exp(-dt * 2.5));
      const need = chaseLift(); S.lift = mix(S.lift, need, 1 - Math.exp(-dt * (need > S.lift ? 4 : 1.5)));
    }
    else V = null;
  }

  // the chase camera's own angle, and how far up (rad) it has to go to see over the slope behind: going downhill the
  // snow behind is higher than the vehicle, and pulled in under it the camera had ended up 1.6 m behind the driver
  const chaseA = () => clamp(V.chase.a - G.pl.lookPitch * 0.6, 0.05, 1.2);
  const backOf = (yaw, a) => [-Math.sin(yaw) * Math.cos(a), Math.sin(a), -Math.cos(yaw) * Math.cos(a)];
  function chaseLift() {
    const ch = V.chase, F = add(V.pos(), [0, ch.up, 0]), yaw = S.chYaw ?? V.yaw(), a0 = chaseA();
    let best = 0, bd = 0;
    for (let l = 0; a0 + l <= 1.25; l += 0.1) { const d = clearance(F, backOf(yaw, a0 + l), ch.D); if (d >= ch.D * 0.9) return l; if (d > bd + 0.3) { bd = d; best = l; } }
    return best;
  }
  // the camera: behind and above the vehicle (up over the slope behind, pulled in where a tree is in the way), or the
  // driver's seat
  function eye() {
    const P = G.pl, C1 = V.cockpit();
    const E1 = { eye: C1.eye, yaw: C1.yaw + P.lookYaw, pitch: C1.pitch + P.lookPitch, roll: C1.roll || 0 };
    const own = V.chaseEye && V.chaseEye();   // (its own, where the usual one won't do: a train in a tunnel)
    const ch = V.chase, p = V.pos(), yaw = S.chYaw ?? V.yaw(), a = Math.min(1.3, chaseA() + S.lift), F = add(p, [0, ch.up, 0]);
    const back = backOf(yaw, a), D = Math.max(1.6, clearance(F, back, ch.D));
    const e = add(F, scl(back, D)); e[1] = Math.max(e[1], hAt(e[0], e[2]) + 0.6);
    const E3 = own || { eye: e, yaw, pitch: -Math.atan2(e[1] - F[1], Math.hypot(e[0] - F[0], e[2] - F[2])) + (ch.look || 0), roll: 0 };
    const k = G.vk; if (k <= 0.001) return E1; if (k >= 0.999) return E3;
    const t = ease(k); return { eye: vmix(E1.eye, E3.eye, t), yaw: angLerp(E1.yaw, E3.yaw, t), pitch: mix(E1.pitch, E3.pitch, t), roll: mix(E1.roll, 0, t) };
  }
  const action = () => (on() && V.action ? V.action() : null);
  function hud() { if (V && V.hud && V.hud()) return; const to = MAP.guide(); if (to && V && arrow(to.p, to.text)) return; $('nav').hidden = true; }
  // the arrow at the top toward t (x, _, z), with a label
  function arrow(t, txt) {
    if (!t) return false;
    const E = eye(), p = V.pos(), dx = t[0] - p[0], dz = t[2] - p[2];
    const fw = [Math.sin(E.yaw), Math.cos(E.yaw)], right = [-Math.cos(E.yaw), Math.sin(E.yaw)];
    $('nav').hidden = false; $('navA').style.transform = `rotate(${Math.atan2(dx * right[0] + dz * right[1], dx * fw[0] + dz * fw[1])}rad)`;
    const s = `${txt}${Math.hypot(dx, dz) < 20 ? ` · ${tr('close!')}` : ''}`;
    if ($('navT').textContent !== s) $('navT').textContent = s;
    return true;
  }
  // whether o is the one being driven, and whether the camera is in its seat (its cab is then left out)
  const drives = (o) => busy() && V.obj === o;
  const cockpit = (o) => drives(o) && G.vk < 0.35;

  // ---------- on the snow: the snowcat and the snowmobile ----------
  // o: { p, yaw, pitch, v }; s: { vmax, vback, acc, coast, brake, turn, len, climb }. It goes where the stick says,
  // follows the ground nose to tail, and stops at a tree, a house, a cliff step up, or the island's edge.
  function ground(o, inp, dt, s) {
    const fwd = inp.up > 0.1 ? 1 : inp.go, braking = inp.down > 0.1;
    const want = braking ? 0 : fwd > 0 ? fwd * s.vmax : fwd * s.vback;
    o.v = o.v || 0;
    o.v = mix(o.v, want, Math.min(1, dt * (braking ? s.brake : Math.abs(want) > Math.abs(o.v) ? s.acc : s.coast)));
    o.yaw += inp.turn * s.turn * dt * (Math.abs(o.v) < 0.4 ? 0.7 : Math.sign(o.v));
    const f = [Math.sin(o.yaw), Math.cos(o.yaw)], step = o.v * dt, nose = (o.v < 0 ? -1 : 1) * s.len / 2;
    let x = clamp(o.p[0] + f[0] * step, G0 + 2, G0 + GS - 2), z = clamp(o.p[2] + f[1] * step, G0 + 2, G0 + GS - 2);
    const into = (x, z) => houseHit(x + f[0] * nose, z + f[1] * nose, 0.3);   // (into a house: one already in it may back out)
    const blocked = (x, z) => { const nx = x + f[0] * nose, nz = z + f[1] * nose; return treeHit(nx, nz) || (into(x, z) && !into(o.p[0], o.p[2])) || hAt(nx, nz) - hAt(o.p[0], o.p[2]) > s.climb; };
    if ((G.world === 'isle' && !isleIn(x, z, 2)) || (Math.abs(step) > 1e-5 && blocked(x, z))) {
      x = o.p[0]; z = o.p[2];
      if (Math.abs(o.v) > 1.5 && G.t - (o.bumpT || 0) > 1) { o.bumpT = G.t; emit('boing', o.p); }
      o.v *= -0.15;
    }
    const L = s.len / 2, hf = hAt(x + f[0] * L, z + f[1] * L), hb = hAt(x - f[0] * L, z - f[1] * L);
    o.p = [x, Math.max(hAt(x, z), (hf + hb) / 2), z];
    o.pitch = mix(o.pitch || 0, -Math.atan2(hf - hb, s.len), Math.min(1, dt * 8));
  }

  // what this device tells the others while driving (net.js): { veh, vi, p, yaw, a, b, ts, v }
  const netState = () => (on() && V.net ? V.net() : null);
  return { start, stop, abort, update, input, eye, action, hud, arrow, drives, cockpit, ground, netState,
    get on() { return busy(); }, pos: () => V && V.pos(), yaw: () => V && V.yaw(), get icon() { return V ? V.icon || '🎮' : ''; } };
})();
