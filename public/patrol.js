// Brickslope ski patrol: the people (and the dog, and the helicopter) who look after the guests.
//   patrollers  three, in red with a white cross, waiting by the patrol hut with their snowmobiles. A guest who has
//               been lying in the snow for a while (time enough for a player to help first) gets one: up the run
//               on a snowmobile, a knee in the snow beside them, and up they get. Now and then the guest needs a
//               ride down: onto the rescue sled behind the snowmobile, down to the hut for a plaster, out happy.
//   helicopter  on its pad in the forest. It flies to a guest who fell off piste and brings them back, and to a
//               snow slide, where the avalanche dog jumps out and sits barking by each skier still under the snow
//               until a player digs them out.
// Tap a patroller, the helicopter or the dog to follow them. The helicopter's card sends it to a fallen guest (so does
// a fallen guest's own card), or hands the player the controls: see "flying it yourself" below. Each device has its own patrol, like its own guests
// (a snow slide is shared, so the dog helps everyone at it).
// Classic script, loaded after snow.js: it uses the game's globals (G, W, Grp, figure, snowmobile, MISSIONS, ...).
// game.js calls PATROL.update(dt), PATROL.draw(cam), PATROL.tap(x, y) and PATROL.lights(...); and, for the player,
// PATROL.send(guest) and PATROL.status(); the helicopter and the snowmobiles are driven through drive.js
// (heliVeh, sledVeh).
'use strict';
const PATROL = (() => {
  const rnd = mulberry32(5150), rr = (a, b) => a + (b - a) * rnd();
  // the hut's door, and the helipad in a clearing in the forest to the south-east (a helicopter needs no road)
  const HUT = [48.2, 58.5], PAD = [77, 88];
  const DOG = 'Rex';
  const COL = { pants: hex('#1F2937'), helmet: hex('#F4F4F4'), glove: hex('#20242B'), goggle: hex('#F59E0B'), sled: hex('#F97316'), heli: hex('#D3262C'), dog: hex('#8B5A2B'), dogD: hex('#3B2A1A'), vest: hex('#F97316') };
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const at = (x, z) => [x, hAt(x, z), z];
  const fwd = (y) => [Math.sin(y), 0, Math.cos(y)];
  const crew = [], tow = new Map();   // (who is on whose sled)
  let heli = null, dog = null, ready = false, scanT = 0, world = null, barkT = 0;
  const slideSeen = new Map();   // (a slide's id: when it was first seen here)

  function init() {
    // (a fresh patrol, for the other world: nobody is left waiting for the old one, or riding with it)
    for (const g of G.guests) {
      if (g.patrolBy) g.patrolBy = null;
      if (g.state === 'carried') { g.door = [HUT[0] - .2, 0, HUT[1]]; g.pos = at(HUT[0], HUT[1]); g.state = 'inside'; g.timer = 5; }
    }
    tow.clear();
    world = G.world; crew.length = 0;
    for (let i = 0; i < 3; i++) {
      // (in a row behind the hut, between it and the next hut: the lodge hides its door side from the camera)
      const home = [44.4 + i * 1.9, 0, 61.4];
      crew.push({ i, home, p: at(home[0], home[2]), yaw: Math.PI / 2, mode: 'home', who: null, P: null, d: 0, sled: false, t: 0, skin: SKIN[i % SKIN.length] });
    }
    PL.on = false;   // (flying it when the world changed: drive.js takes the player back to the map)
    heli = { p: at(PAD[0], PAD[1]), yaw: Math.PI / 2, mode: 'pad', rotor: 0, spin: 0, job: null, to: null, alt: 0, t: 0, who: null, tilt: 0, bank: 0 };
    dog = { p: [...heli.p], yaw: 0, mode: 'heli', target: null, ph: 0, wag: 0 };
    ready = true;
  }

  // ---------- the snowmobile crew ----------
  // (the run's bottom: where a snowmobile gets onto it from the village side)
  const runEnd = (P) => { const a = pathAt(P, P.len); return at(a.p[0], a.p[1]); };
  function drive(c, to, speed, dt) {
    const d = [to[0] - c.p[0], to[2] - c.p[2]], l = Math.hypot(d[0], d[1]);
    if (l < 0.5) return true;
    c.yaw = angLerp(c.yaw, Math.atan2(d[0], d[1]), Math.min(1, dt * 5));
    const s = Math.min(l, speed * dt); c.p = at(c.p[0] + d[0] / l * s, c.p[2] + d[1] / l * s);
    return false;
  }
  // along the run: up (dir -1) or down (dir 1) to distance `to`
  function alongRun(c, to, speed, dt) {
    const dir = Math.sign(to - c.d) || 1;
    c.d += dir * Math.min(Math.abs(to - c.d), speed * dt);
    const a = pathAt(c.P, c.d), n = [-a.d[1], a.d[0]], x = a.p[0] + n[0] * c.P.w * 0.45, z = a.p[1] + n[1] * c.P.w * 0.45;
    c.p = at(x, z); c.yaw = angLerp(c.yaw, Math.atan2(a.d[0] * dir, a.d[1] * dir), Math.min(1, dt * 6));
    return Math.abs(to - c.d) < 0.3;
  }
  function dispatch(c, g) {
    const P = G.paths[g.path];
    c.who = g; c.P = P; c.d = P.len; c.mode = 'toRun'; c.sled = P.diff >= 3 || rnd() < 0.25;
    g.patrolBy = c; emit('engine', c.p);
  }
  function crewStep(c, dt) {
    const g = c.who, waiting = g && g.state === 'fallen' && g.patrolBy === c && !g.ctrl && !g.remote;   // (a player who took the guest over: not ours any more)
    if (c.mode === 'player' || c.mode === 'remote') return;   // (the player drives it, drive.js; or a friend, remote)
    if (c.mode === 'home') { c.yaw = angLerp(c.yaw, Math.PI / 2, Math.min(1, dt * 3)); return; }
    if (c.mode === 'toRun') { if (!waiting) return back(c); if (drive(c, runEnd(c.P), 7, dt)) { c.mode = 'up'; c.d = c.P.len; } return; }
    if (c.mode === 'up') { if (!waiting) return back(c); if (alongRun(c, Math.min(c.P.len, g.d + 1.5), 8, dt)) { c.mode = 'help'; c.t = 2.6; } return; }
    if (c.mode === 'help') {
      if (!waiting) return back(c);
      c.yaw = angLerp(c.yaw, Math.atan2(g.pos[0] - c.p[0], g.pos[2] - c.p[2]), Math.min(1, dt * 5));
      if ((c.t -= dt) > 0) return;
      g.patrolBy = null; g.fallT = 0;
      if (c.sled) { g.state = 'carried'; tow.set(g, c); toastNear(c.p, tr('🚑 {name} gets a ride down on the sled', { name: g.name })); }
      else { g.state = 'ski'; g.waveT = 2.5; feel(g, '😊'); toastNear(c.p, tr('🚑 The ski patrol helped {name} up', { name: g.name })); c.who = null; }
      c.mode = 'down'; return;
    }
    if (c.mode === 'down') {
      if (alongRun(c, c.P.len, 7, dt)) c.mode = 'home2';
      carry(c, dt); return;
    }
    if (c.mode === 'home2') {
      const done = drive(c, c.home, 7, dt); carry(c, dt);
      if (done) {
        c.mode = 'home'; c.P = null;
        const w = c.who; c.who = null;
        if (w && w.state === 'carried') { tow.delete(w); w.pos = at(HUT[0] + .5, HUT[1]); w.door = [HUT[0] - .2, 0, HUT[1]]; w.goal = null; w.state = 'toLodge'; feel(w, '🩹'); }
      }
    }
  }
  function back(c) { if (c.who && c.who.patrolBy === c) c.who.patrolBy = null; c.who = null; c.mode = c.mode === 'toRun' ? 'home2' : 'down'; }
  // the guest on the sled, lying behind the snowmobile
  function carry(c) {
    const g = c.who; if (!g || g.state !== 'carried') return;
    const f = fwd(c.yaw); g.pos = add(c.p, add(scl(f, -2.4), [0, 0.25, 0])); g.yaw = c.yaw;
  }

  // ---------- the helicopter ----------
  // a flight: up to well over everything between here and there, across, and down
  function fly(to, job) {
    let top = 0;
    for (let i = 0; i <= 20; i++) { const x = mix(heli.p[0], to[0], i / 20), z = mix(heli.p[2], to[2], i / 20); top = Math.max(top, hAt(x, z)); }
    heli.to = at(to[0], to[2]); heli.alt = Math.max(top + 12, heli.p[1]); heli.job = job; heli.mode = 'spinup'; heli.t = 0;
    emit('rotor', heli.p);
  }
  function heliStep(dt) {
    const H = heli;
    H.spin = mix(H.spin, H.mode === 'pad' || H.mode === 'ground' && H.t > 3 ? 0 : 1, Math.min(1, dt * (H.spin < .5 ? 0.6 : 1.2)));
    H.rotor += dt * 32 * H.spin;
    if (H.mode === 'pilot') return pilotStep(dt);
    if (H.mode === 'remote') return;   // (a friend flies it: remote)
    H.tilt = mix(H.tilt, H.mode === 'fly' ? 0.12 : 0, Math.min(1, dt * 2)); H.bank = mix(H.bank, 0, Math.min(1, dt * 2));
    if (H.mode === 'pad' || H.mode === 'ground') return;
    if (H.mode === 'spinup') { if ((H.t += dt) > 1.6) H.mode = 'climb'; return; }
    if (H.mode === 'climb') { H.p[1] = Math.min(H.alt, H.p[1] + 5 * dt); const d = [H.to[0] - H.p[0], H.to[2] - H.p[2]]; H.yaw = angLerp(H.yaw, Math.atan2(d[0], d[1]), Math.min(1, dt * 1.5)); if (H.p[1] >= H.alt - 0.1) H.mode = 'fly'; return; }
    if (H.mode === 'fly') {
      const d = [H.to[0] - H.p[0], H.to[2] - H.p[2]], l = Math.hypot(d[0], d[1]);
      H.yaw = angLerp(H.yaw, Math.atan2(d[0], d[1]), Math.min(1, dt * 2));
      const s = Math.min(l, 14 * dt * Math.min(1, l / 10 + 0.25)); H.p = [H.p[0] + d[0] / Math.max(l, 1e-6) * s, H.p[1], H.p[2] + d[1] / Math.max(l, 1e-6) * s];
      if (l < 0.3) H.mode = 'descend';
      return;
    }
    if (H.mode === 'descend') {
      const gnd = hAt(H.p[0], H.p[2]); H.p[1] = Math.max(gnd, H.p[1] - Math.max(1.2, (H.p[1] - gnd) * 0.9) * dt);
      if (H.p[1] <= gnd + 0.01) { H.mode = H.job === 'home' ? 'pad' : 'ground'; H.t = 0; emit('rotor', H.p); landed(); }
    }
  }
  // down on the snow: what the flight was for
  function landed() {
    const H = heli;
    if (H.job === 'home') { dog.mode = 'heli'; if (H.who) { const w = H.who; H.who = null; w.door = [HUT[0] - .2, 0, HUT[1]]; w.pos = at(HUT[0], HUT[1]); w.goal = null; w.state = 'inside'; w.timer = 15; } return; }   // (into the patrol hut for a plaster)
    if (H.job === 'slide') { dog.mode = 'run'; dog.p = add(H.p, [1.2, 0, 0]); dog.target = null; }
  }
  // on the ground at a job: fetch the guest, or wait for the dog and the diggers
  function groundStep(dt) {
    const H = heli; H.t += dt;
    if (H.job === 'guest') {
      const g = H.who;
      if (!g || (g.state !== 'fallen' && g.state !== 'carried') || g.ctrl || g.remote) { H.who = null; return fly([PAD[0], 0, PAD[1]], 'home'); }
      if (H.t > 2.5 && g.state === 'fallen') { g.state = 'carried'; g.patrolBy = null; g.fallT = 0; tow.set(g, 'heli'); toastNear(H.p, tr('🚁 {name} flies home in the helicopter', { name: g.name })); }
      if (H.t > 4) fly([PAD[0], 0, PAD[1]], 'home');
      return;
    }
    if (H.job === 'slide' && dog.mode === 'aboard') fly([PAD[0], 0, PAD[1]], 'home');
  }
  // the dog: from buried skier to buried skier, sitting and barking by each until they are dug out
  function slideMission() { return MISSIONS.state.list.find((m) => m.kind === 'slide' && !m.done); }
  function dogStep(dt) {
    if (dog.mode === 'heli' || dog.mode === 'aboard') { dog.p = add(heli.p, [0, 0.6, 0]); return; }
    const m = slideMission(), left = m ? m.victims.filter((v, i) => !(m.mask & (1 << i))) : [];
    if (!left.length) { dog.target = null; if (dogTo(heli.p, 5, dt)) dog.mode = 'aboard'; return; }
    if (!dog.target || !left.includes(dog.target)) { dog.target = left.reduce((a, v) => (flat(dog.p, [v.x, 0, v.z]) < flat(dog.p, [a.x, 0, a.z]) ? v : a)); dog.mode = 'run'; }
    const spot = [dog.target.x + 0.9, 0, dog.target.z + 0.6];
    if (dog.mode === 'run' && dogTo(spot, 5, dt)) { dog.mode = 'sit'; toastNear(dog.p, tr('🐕 {dog} found {name}! Dig here!', { dog: DOG, name: dog.target.g.name })); }
    if (dog.mode === 'sit') {
      dog.yaw = angLerp(dog.yaw, Math.atan2(dog.target.x - dog.p[0], dog.target.z - dog.p[2]), Math.min(1, dt * 4));
      if ((barkT -= dt) <= 0) { barkT = 1.6; if (nearCam(dog.p, 30)) emit('bark', dog.p); }
    }
  }
  // on the ground, or up on the snow slide's chunks where it ran over them
  function onDebris(x, z) {
    let y = hAt(x, z);
    for (const c of MISSIONS.state.debris) if (Math.abs(c.p[0] - x) < c.s * .6 && Math.abs(c.p[2] - z) < c.s * .6) y = Math.max(y, c.p[1] + c.s * .3);
    return [x, y, z];
  }
  function dogTo(to, speed, dt) {
    const d = [to[0] - dog.p[0], to[2] - dog.p[2]], l = Math.hypot(d[0], d[1]);
    if (l < 0.3) return true;
    dog.yaw = angLerp(dog.yaw, Math.atan2(d[0], d[1]), Math.min(1, dt * 8));
    const s = Math.min(l, speed * dt); dog.p = onDebris(dog.p[0] + d[0] / l * s, dog.p[2] + d[1] / l * s); dog.ph += dt * 14;
    return false;
  }
  // somewhere to land near p: open snow a few metres off, out of the trees
  function landingNear(p) {
    for (let r = 5; r < 14; r += 1.5) for (let k = 0; k < 12; k++) {
      const a = k / 12 * 6.28, x = p[0] + Math.cos(a) * r, z = p[2] + Math.sin(a) * r;
      if (!inFine(Math.floor(x), Math.floor(z)) || (G.world === 'isle' && !isleIn(x, z, 3))) continue;
      let clear = true; for (let i = -2; i <= 2 && clear; i++) for (let j = -2; j <= 2 && clear; j++) if (treeHit(x + i, z + j)) clear = false;
      if (clear && Math.abs(hAt(x + 2, z) - hAt(x - 2, z)) < 1.6 && Math.abs(hAt(x, z + 2) - hAt(x, z - 2)) < 1.6) return [x, 0, z];
    }
    return [p[0] + 6, 0, p[2]];
  }

  // ---------- sending it ----------
  // free for a new job: on its pad, or on the way home with nobody aboard (and nobody flying it)
  const heliFree = () => !PL.on && (heli.mode === 'pad' || (heli.job === 'home' && !heli.who && heli.mode !== 'ground'));
  const canFetch = (g) => g && g.state === 'fallen' && !g.ctrl && !g.remote;
  // the player sends the helicopter to a fallen guest (from the guest's card, or the helicopter's)
  function send(g) {
    if (!ready || !canFetch(g)) return false;
    if (heli.who === g) { toast(tr('🚁 The helicopter is already on its way to {name}', { name: g.name })); return true; }
    if (!heliFree()) { toast(tr('🚁 The helicopter is busy. Try again soon!')); return false; }
    const c = g.patrolBy && g.patrolBy !== 'heli' ? g.patrolBy : null;
    if (c && crew.includes(c)) back(c);   // (the snowmobile turns round: the helicopter takes this one)
    heli.who = g; g.patrolBy = 'heli'; fly(landingNear(g.pos), 'guest');
    G.iso.follow = heli; toast(tr('🚁 The helicopter is on its way to {name}!', { name: g.name }));
    return true;
  }
  // who the helicopter's card offers to fetch: whoever has been lying in the snow longest
  function rescueTarget() {
    if (!heliFree()) return null;
    let best = null; for (const g of G.guests) if (canFetch(g) && g.patrolBy !== 'heli' && (!best || g.fallT > best.fallT)) best = g;
    return best;
  }
  function status() {
    const H = heli;
    if (PL.on) return tr('🎮 You are flying it');
    if (H.mode === 'remote') return tr('🎮 {friend} is flying it', { friend: H.by ? H.by.animal : '🙂' });
    if (H.mode === 'pad') return tr('🚁 Ready on the helipad');
    return H.job === 'slide' ? tr('🚁 Flying to the snow slide') : H.job === 'home' ? tr('🚁 Flying home') : tr('🚁 Rescue flight for {name}', { name: H.who ? H.who.name : '' });
  }

  // ---------- flying it yourself ----------
  // The stick (or the arrows, W A S D) flies forward and back and turns; ⬆️ / ⬇️ (Space / Shift) climb and come down.
  // Nothing can go wrong: it stays clear of the snow and the treetops, rises over a slope ahead in good time, and
  // only settles where the snow is open. Low by a fallen guest, the button picks them up (or, in the air, lands
  // there by itself); at the helipad or the patrol hut it drops them off for stars. At a snow slide it lets Rex out.
  // Back (Esc) hands it to its own pilot again, who flies it home.
  const PL = { on: false, v: 0, vy: 0, turn: 0, low: false, rotorT: 0, chYaw: null, landAt: null };
  function take() {
    const H = heli;
    if (H.who && H.who.state !== 'carried') { if (H.who.patrolBy === 'heli') H.who.patrolBy = null; H.who = null; }   // (a flight on its way: yours now)
    if (dog.mode === 'aboard') dog.mode = 'heli';
    H.job = null; H.mode = 'pilot'; H.to = null;
    Object.assign(PL, { on: true, v: 0, vy: 0, turn: 0, rotorT: 0, landAt: null, low: H.p[1] - hAt(H.p[0], H.p[2]) < 0.3 });
    emit('rotor', H.p);
  }
  function release() {
    PL.on = false;
    const H = heli, low = H.p[1] - hAt(H.p[0], H.p[2]) < 0.3;
    if (dog.mode === 'run' || dog.mode === 'sit') { if (low) { H.mode = 'ground'; H.job = 'slide'; H.t = 0; } else fly(landingNear(dog.p), 'slide'); }   // (it waits for the dog)
    else if (low && flat(H.p, [PAD[0], 0, PAD[1]]) < 4) { H.mode = 'pad'; H.job = 'home'; landed(); }
    else fly([PAD[0], 0, PAD[1]], 'home');   // (a guest still aboard goes to the hut from the pad)
  }
  // the highest thing under (x, z): the snow, or the top of a tree
  function skyFloor(x, z) {
    let y = hAt(x, z); const xi = Math.floor(x), zi = Math.floor(z);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const a = G.TH.get((xi + i) + ',' + (zi + j)); if (!a) continue;
      for (const t of a) if (Math.hypot(t[0] - x, t[1] - z) < 0.8 * t[2] + 1.2) y = Math.max(y, hAt(t[0], t[1]) + 2.6 * t[2] + 0.6);
    }
    return y;
  }
  function pilotStep(dt) {
    if (G.mode !== 'drive') return;   // (the camera still gliding out: it hovers)
    const H = heli, inp = DRIVE.input();
    let turn = inp.turn, go = inp.go, lift = inp.up - inp.down;
    if (Math.abs(turn) > 0.1 || Math.abs(go) > 0.1 || Math.abs(lift) > 0.1) PL.landAt = null;   // (the player's hands on the controls)
    // landing by itself: across to the open snow, turning toward it, then gently down
    if (PL.landAt) {
      const d = [PL.landAt[0] - H.p[0], PL.landAt[2] - H.p[2]], l = Math.hypot(d[0], d[1]);
      if (l > 0.6) { H.yaw = angLerp(H.yaw, Math.atan2(d[0], d[1]), Math.min(1, dt * 2.5)); go = clamp(l / 8, 0.15, 0.7) * Math.max(0, Math.cos(angLerp(0, Math.atan2(d[0], d[1]) - H.yaw, 1))); }
      else { PL.v *= Math.exp(-dt * 4); lift = -1; }
      if (PL.low) PL.landAt = null;
    }
    PL.turn = mix(PL.turn, turn, Math.min(1, dt * 4));
    H.yaw += PL.turn * 1.5 * dt;
    const vT = go > 0 ? go * 16 : go * 6;
    PL.v = mix(PL.v, vT, Math.min(1, dt * (Math.abs(vT) > Math.abs(PL.v) ? 0.9 : 1.4)));
    PL.vy = mix(PL.vy, lift * 6, Math.min(1, dt * 3));
    H.tilt = mix(H.tilt, PL.v / 16 * 0.22, Math.min(1, dt * 3)); H.bank = mix(H.bank, -PL.turn * Math.min(1, Math.abs(PL.v) / 6 + 0.3) * 0.22, Math.min(1, dt * 3));
    if ((PL.rotorT -= dt) <= 0) { PL.rotorT = 1.8; emit('rotor', H.p); }
    if (PL.low) {   // on the snow, the rotor turning: off again with ⬆️ or the stick
      if (lift > 0.1 || Math.abs(go) > 0.2) { PL.low = false; PL.vy = Math.max(PL.vy, 3); }
      else { PL.v = 0; H.p = at(H.p[0], H.p[2]); return; }
    }
    const f = fwd(H.yaw);
    const x = clamp(H.p[0] + f[0] * PL.v * dt, G0 + 2, G0 + GS - 2), z = clamp(H.p[2] + f[2] * PL.v * dt, G0 + 2, G0 + GS - 2);
    const gnd = hAt(x, z), top = skyFloor(x, z), open = top <= gnd + 0.05;
    let y = H.p[1] + PL.vy * dt;
    // a slope or a forest ahead: up over it in good time
    if (Math.abs(PL.v) > 1) {
      const k = Math.sign(PL.v) * Math.min(12, Math.abs(PL.v) * 0.9), ax = x + f[0] * k, az = z + f[2] * k, ah = skyFloor(ax, az);
      const want = ah + (ah <= hAt(ax, az) + 0.05 ? 0.6 : 1.6);
      if (y < want) { y = Math.min(want, y + Math.max(2.5, (want - y) * 2.5) * dt); PL.vy = Math.max(PL.vy, 0); }
    }
    const min = open ? gnd : top + 1;   // (right down onto open snow, never into the trees)
    if (y < min) { y = min; PL.vy = Math.max(0, PL.vy); }
    y = Math.min(y, gnd + 45);
    H.p = [x, y, z];
    if (open && y - gnd < 0.05 && Math.abs(PL.v) < 1.5 && lift <= 0) { PL.low = true; PL.v = 0; H.p = at(x, z); }
  }
  const heliR = (H) => m3mul(rY(H.yaw), m3mul(rX(H.tilt || 0), rZ(H.bank || 0)));
  // the pilot's seat, looking out of the bubble (leaning into the turn, a little)
  const heliSeat = () => { const H = heli; return { eye: add(H.p, m3v(heliR(H), [-.4, 1.62, 1.05])), yaw: H.yaw, pitch: -0.36 - (H.tilt || 0) * 0.8, roll: (H.bank || 0) * 0.5 }; };
  // the button: what can be done here
  function nearestFallen(p, r) { let best = null, bd = r; for (const g of G.guests) { if (!canFetch(g)) continue; const d = flat(g.pos, p); if (d < bd) { bd = d; best = g; } } return best; }
  function action() {
    if (!PL.on) return null;
    const H = heli, low = PL.low || H.p[1] - hAt(H.p[0], H.p[2]) < 0.4;
    const land = (p) => () => { PL.landAt = landingNear(p); };
    const w = H.who && H.who.state === 'carried' ? H.who : null;
    if (w) {
      const home = flat(H.p, [PAD[0], 0, PAD[1]]) < 12 || flat(H.p, [HUT[0], 0, HUT[1]]) < 16;
      if (!home) return null;
      return low ? { label: tr('🏥 Drop off {name}', { name: w.name }), run: dropOff } : { label: tr('⬇️ Land'), run: () => { PL.landAt = [H.p[0], 0, H.p[2]]; } };
    }
    const g = nearestFallen(H.p, low ? 15 : 26);
    if (g) return low ? { label: tr('🚁 Pick up {name}', { name: g.name }), run: () => pickUp(g) } : { label: tr('⬇️ Land by {name}', { name: g.name }), run: land(g.pos) };
    const m = slideMission();
    if (m && dog.mode === 'heli') {
      const v = m.victims.find((v, i) => !(m.mask & (1 << i)) && flat(H.p, [v.x, 0, v.z]) < 32);
      if (v) return low ? { label: tr('🐕 {dog}, find them!', { dog: DOG }), run: dogOut } : { label: tr('⬇️ Land at the snow slide'), run: land([v.x, 0, v.z]) };
    }
    return null;
  }
  function pickUp(g) {
    if (!canFetch(g) || heli.who) return;
    g.state = 'carried'; g.patrolBy = null; g.fallT = 0; heli.who = g; tow.set(g, 'heli');
    emit('help', g.pos); toast(tr('🚁 {name} is on board! Fly to the helipad 🅷', { name: g.name }));
  }
  function dropOff() {
    const w = heli.who; if (!w) return;
    heli.who = null; tow.delete(w);
    w.door = [HUT[0] - .2, 0, HUT[1]]; w.pos = at(HUT[0], HUT[1]); w.goal = null; w.state = 'inside'; w.timer = 15;
    G.assists++; WISHES.note('help'); TOYS.give(4, tr('🩹 {name} is safe and sound!', { name: w.name }), heli.p);
  }
  function dogOut() { dog.mode = 'run'; dog.p = add(heli.p, [1.2, 0, 0]); dog.target = null; emit('bark', dog.p); }
  // the arrow at the top while flying: the helipad with a guest aboard, else the guest lying longest in the snow,
  // else a snow slide while the dog is aboard
  function hud() {
    const nav = $('nav'), H = heli;
    let t = null, txt = '';
    if (H.who && H.who.state === 'carried') { t = [PAD[0], 0, PAD[1]]; txt = tr('🅷 The helipad'); }
    else {
      const g = nearestFallen(H.p, 1e9); const m = slideMission();
      if (g) { t = g.pos; txt = `🆘 ${g.name}`; }
      else if (m && dog.mode === 'heli') { const v = m.victims.find((v, i) => !(m.mask & (1 << i))); if (v) { t = [v.x, 0, v.z]; txt = tr('❄️ Snow slide'); } }
    }
    return DRIVE.arrow(t, txt);
  }

  // ---------- the vehicles as drive.js drives them ----------
  const heliVeh = {
    get obj() { return heli; }, get follow() { return heli; }, icon: '🚁', hello: '🚁 You are the pilot! Up and away!',
    ui: { push: 'Up', pull: 'Down', keys: '◀ ▶ turn · ▲ ▼ fly · Space up · Shift down · E help · V camera · Esc back' },
    take, release, pos: () => heli.p, yaw: () => heli.yaw, cockpit: heliSeat,
    by: () => NET.driverOf('heli', 0), net: () => ({ veh: 1, vi: 0, p: heli.p, yaw: heli.yaw, a: heli.tilt, b: heli.bank, v: PL.v }), chase: { D: 11, up: 1.6, a: 0.4, look: 0.02 }, action, hud,
  };
  function pilot() { if (ready) DRIVE.start(heliVeh); }
  // a snowmobile: help fallen guests up; one riding on its sled is dropped off at the patrol hut
  function sledVeh(c) {
    return {
      obj: c, follow: c, icon: '🛷', hello: '🛷 You drive the snowmobile! Find someone who fell and help them up.',
      ui: { push: 'Go', pull: 'Stop', keys: '◀ ▶ turn · ▲ ▼ drive · E help · V camera · Esc back' },
      take() {
        if (c.who && c.who.state !== 'carried') { if (c.who.patrolBy === c) c.who.patrolBy = null; c.who = null; }
        c.mode = 'player'; c.v = 0; c.P = null; emit('engine', c.p);
      },
      release() { c.mode = 'home2'; c.v = 0; },   // (back to the hut by itself, a guest on the sled dropped off there)
      pos: () => c.p, yaw: () => c.yaw,
      by: () => NET.driverOf('sled', c.i), net: () => ({ veh: 3, vi: c.i, p: c.p, yaw: c.yaw, a: c.pitch, v: c.v }),
      cockpit: () => ({ eye: add(c.p, add(scl(fwd(c.yaw), -0.2), [0, 1.45, 0])), yaw: c.yaw, pitch: -0.22 - (c.pitch || 0), roll: 0 }),
      chase: { D: 6, up: 1.3, a: 0.34, look: 0.08 },
      step(dt, inp) { DRIVE.ground(c, inp, dt, { vmax: 11, vback: 3, acc: 1.4, coast: 1.2, brake: 4, turn: 1.8, len: 1.6, climb: 0.9 }); carry(c); },
      sound: () => (Math.abs(c.v || 0) > 0.5 ? ['engine', 1.4] : null),
      action() {
        const w = c.who && c.who.state === 'carried' ? c.who : null;
        if (w) return flat(c.p, [HUT[0], 0, HUT[1]]) < 12 ? { label: tr('🏥 Drop off {name}', { name: w.name }), run: () => sledDrop(c) } : null;
        const g = nearestFallen(c.p, 4); if (!g) return null;
        return { label: tr('🤝 Help {name}', { name: g.name }), run: () => helpUp(g) };
      },
      hud() {
        if (c.who && c.who.state === 'carried') return DRIVE.arrow([HUT[0], 0, HUT[1]], tr('🏥 The patrol hut'));
        const g = nearestFallen(c.p, 1e9); return g ? DRIVE.arrow(g.pos, `🆘 ${g.name}`) : false;
      },
    };
  }
  function helpUp(g) {
    if (!canFetch(g)) return;
    if (crew.includes(g.patrolBy)) back(g.patrolBy); else if (g.patrolBy === 'heli') g.patrolBy = null;
    g.state = 'ski'; g.patrolBy = null; g.fallT = 0; g.waveT = 2.5; G.assists++; emit('help', g.pos);
    WISHES.note('help'); TOYS.give(3, tr('{name} is up again!', { name: g.name }), g.pos);
  }
  function sledDrop(c) {
    const w = c.who; if (!w) return;
    c.who = null; tow.delete(w); w.pos = at(HUT[0] + .5, HUT[1]); w.door = [HUT[0] - .2, 0, HUT[1]]; w.goal = null; w.state = 'toLodge'; feel(w, '🩹');
    G.assists++; WISHES.note('help'); TOYS.give(3, tr('🩹 {name} is safe and sound!', { name: w.name }), c.p);
  }

  // ---------- update ----------
  const nearCam = (p, r) => flat(p, G.iso.target) < r || (G.sel && G.mode === 'fps' && flat(p, G.sel.pos) < r);
  // (only for whoever is watching: following one of them, or riding close by; else the messages pile up)
  function toastNear(p, msg) { if (followed() || (G.mode === 'fps' && G.sel && flat(p, G.sel.pos) < 25)) toast(msg); }
  const followed = () => G.iso.follow && (crew.includes(G.iso.follow) || G.iso.follow === heli || G.iso.follow === dog);
  function update(dt) {
    if (!ready || world !== G.world) init();
    // calls: whoever has been lying in the snow long enough; off piste, the helicopter
    if ((scanT -= dt) <= 0) {
      scanT = 1;
      for (const g of G.guests) {
        if (g.state !== 'fallen' || g.ctrl || g.remote || g.patrolBy || g.fallT < 16) continue;
        const P = G.paths[g.path];
        // (off piste: the helicopter if it is free, else a snowmobile like anywhere else)
        if (P && P.off && heli.mode === 'pad' && heli.spin < 0.05) { heli.who = g; g.patrolBy = 'heli'; fly(landingNear(g.pos), 'guest'); continue; }
        const free = crew.filter((c) => c.mode === 'home');
        if (free.length) dispatch(free[Math.floor(rnd() * free.length)], g);
      }
      const m = slideMission();
      if (m && !slideSeen.has(m.id)) slideSeen.set(m.id, G.t);
      if (m && heli.mode === 'pad' && heli.spin < 0.05 && G.t - slideSeen.get(m.id) > 6) { const v = m.victims.find((v, i) => !(m.mask & (1 << i))); if (v) fly(landingNear([v.x, 0, v.z]), 'slide'); }
    }
    for (const c of crew) crewStep(c, dt);
    heliStep(dt);
    if (heli.mode === 'ground') groundStep(dt);
    if (heli.who && heli.who.state === 'carried') { heli.who.pos = add(heli.p, [0, 0.4, 0]); }
    dogStep(dt);
    const I = G.iso;
    if (I.follow && (crew.includes(I.follow) || I.follow === heli || I.follow === dog) && !I.fly && G.mode === 'iso') {
      // (the camera looks at the ground: aim at the spot on it behind the helicopter, so one in the air stays in view)
      const p = I.follow.p, gy = hAt(p[0], p[2]), up = Math.max(0, p[1] - gy), k = up / Math.sin(ISO_PITCH) * Math.cos(ISO_PITCH);
      I.target = vmix(I.target, [p[0] - Math.sin(I.yaw) * k, gy, p[2] - Math.cos(I.yaw) * k], Math.min(1, dt * 3));
    }
  }

  // ---------- tapping ----------
  function tap(x, y) {
    const cand = crew.map((c) => ({ o: c, p: add(c.p, [0, 1, 0]) })).concat([{ o: heli, p: add(heli.p, [0, 1.5, 0]) }]);
    if (dog.mode !== 'heli' && dog.mode !== 'aboard') cand.push({ o: dog, p: add(dog.p, [0, .4, 0]) });
    let best = null, bd = 50;
    for (const c of cand) { const s = project(c.p); const d = Math.hypot(s[0] - x, s[1] - y); if (s[2] < 1 && d < bd) { bd = d; best = c.o; } }
    if (!best) return false;
    G.iso.follow = best;
    if (best === heli) { emit('rotor', heli.p); showVehCard(heliCard, x, y); } else if (best === dog) { emit('bark', dog.p); toast(tr('🐕 {dog} is sniffing for skiers under the snow', { dog: DOG })); }
    else { emit('honk', best.p); showVehCard(sledCard(best), x, y); }
    return true;
  }
  // ---------- a friend drives it (net.js) ----------
  // st: where it is on their device now ({ p, yaw, a: pitch or tilt, b: bank }), or null when they let go; who: their
  // animal and colour. Our own pilots step aside while they have it, and take it back after.
  function remote(kind, i, st, who) {
    if (!ready) return;
    if (kind === 'heli') {
      const H = heli;
      if (PL.on) return;   // (ours: the server tells them so)
      if (st) {
        if (H.mode !== 'remote') {
          if (H.who && H.who.state !== 'carried') { if (H.who.patrolBy === 'heli') H.who.patrolBy = null; H.who = null; }
          if (dog.mode === 'aboard') dog.mode = 'heli';
          H.job = null; H.to = null; H.mode = 'remote';
        }
        H.p = st.p; H.yaw = st.yaw; H.tilt = st.a; H.bank = st.b; H.by = who;
      } else if (H.mode === 'remote') { H.by = null; release(); }
      return;
    }
    const c = crew.find((c) => c.i === i);
    if (!c || c.mode === 'player') return;
    if (st) {
      if (c.mode !== 'remote') { if (c.who && c.who.state !== 'carried') { if (c.who.patrolBy === c) c.who.patrolBy = null; c.who = null; } c.mode = 'remote'; c.P = null; }
      c.p = st.p; c.yaw = st.yaw; c.pitch = st.a; c.by = who;
      if (c.who && c.who.state === 'carried') carry(c);
    } else if (c.mode === 'remote') { c.by = null; c.mode = 'home2'; }
  }

  // the cards a tap opens (game.js showVehCard): what it's doing, drive it, and for the helicopter a rescue to send
  const heliCard = {
    title: '🚁 Rescue helicopter', status, go: ['🚁 Fly it!', pilot],
    extra: () => { const f = rescueTarget(); return f ? ['🆘 Fetch {name}', { name: f.name }, () => send(f)] : null; },
  };
  const sledCard = (c) => ({
    title: '🛷 Snowmobile', go: ['🎮 Drive!', () => DRIVE.start(sledVeh(c))], extra: () => null,
    status() {
      const n = c.who ? c.who.name : '';
      return c.mode === 'player' ? tr('🎮 You are driving it') : c.mode === 'remote' ? tr('🎮 {friend} is driving it', { friend: c.by ? c.by.animal : '🙂' }) : c.mode === 'home' ? tr('🚑 Waiting by the patrol hut') : c.mode === 'help' ? tr('🚑 Helping {name}', { name: n }) : c.who && c.who.state === 'carried' ? tr('🚑 Taking {name} down on the sled', { name: n }) : c.who ? tr('🚑 On the way to {name}', { name: n }) : tr('🚑 Going back to the hut');
    },
  });
  // headlights and the helicopter's searchlight after dark (game.js pickLamps)
  function lights(cand, d2) {
    if (!G.night) return;
    for (const c of crew) { if (c.mode === 'home') continue; const p = add(c.p, scl(fwd(c.yaw), 3.5)); const d = d2(p); if (d < 4900) cand.push([p[0], c.p[1] + 1.4, p[2], 6, d - 20]); }
    if (heli.mode !== 'pad' && heli.mode !== 'ground') { const g = hAt(heli.p[0], heli.p[2]); const d = d2(heli.p); if (d < 4900) cand.push([heli.p[0], g + 3, heli.p[2], 9, d - 30]); }
  }

  // ---------- drawing ----------
  const patroller = (p, yaw, c, pose, arms) => figure(p, yaw, { pose, jacket: C.red, pants: COL.pants, skin: c.skin, helmet: COL.helmet, head: 'helmet', goggle: COL.goggle, glove: COL.glove, cross: true, arms, skis: pose === 'stand', skiCol: C.yellow });
  function drawCrew(c, far) {
    const out = c.mode !== 'home';
    // (far away: a red snowmobile with a red rider on it, two pieces)
    if (far) { const g = new Grp(c.p, rY(c.yaw)); g.box([0, .35, 0], [.75, .5, 1.5], C.red, MAT(.8)); g.box([0, 1.0, -.15], [.45, .8, .35], C.red, MAT(.6)); return; }
    if (c.mode === 'help') {
      const g = c.who, f = fwd(c.yaw), side = [f[2], 0, -f[0]];
      snowmobile(add(c.p, scl(side, 1.8)), c.yaw + 0.4);
      patroller(add(g.pos, scl(f, -0.9)), c.yaw, c, 'kneel', [[-1.2, .1], [-1.0, .1]]);
      return;
    }
    snowmobile(c.p, c.yaw);
    const f = fwd(c.yaw);
    if (!DRIVE.cockpit(c)) patroller(add(c.p, add(scl(f, -0.15), [0, 0.42, 0])), c.yaw, c, 'sit', [[-1.1, .15], [-1.1, .15]]);
    // a blue light on the handlebar while on a call
    if (out) W.box(add(c.p, add(scl(f, 0.25), [0, 1.0, 0])), [.12, .12, .12], C.azure, MAT(.8, Math.sin(G.t * 10 + c.i) > 0 ? 3 : .3), I3, false);
    if (c.sled || tow.get(c.who) === c) drawSled(c, f);
  }
  function drawSled(c, f) {
    const p = add(c.p, scl(f, -2.4)), g = new Grp(p, rY(c.yaw));
    wbeam(add(c.p, add(scl(f, -0.7), [0, .3, 0])), add(p, add(scl(f, 0.85), [0, .25, 0])), .05, C.dgrey, MAT(.8), 'cyl');
    g.box([0, .15, 0], [.75, .2, 1.8], COL.sled, MAT(.8)); g.box([0, .3, .85], [.7, .16, .1], COL.sled, MAT(.8)); g.box([0, .28, 0], [.6, .04, 1.6], C.dgrey, MAT(.4));
    const w = c.who;
    if (w && w.state === 'carried') { const A = w.app; figure(add(p, [0, .35, -0.6]), c.yaw, { R: rX(Math.PI / 2), jacket: A.jacket, pants: A.pants, skin: A.skin, helmet: A.helmet, head: 'helmet', goggle: A.goggle, glove: A.glove, arms: [[-.3, .2], [-.3, .2]] }); g.box([0, .5, -0.1], [.7, .06, .9], hex('#2563EB'), MAT(.4)); }
  }
  function drawHeli() {
    const H = heli, g = new Grp(H.p, heliR(H)), R = COL.heli, M = MAT(.85);
    const inside = DRIVE.cockpit(heli);   // (from the pilot's seat: the cabin around the camera stays out of the way)
    if (inside) {
      // the dashboard in front of the pilot, its lights blinking, and the skids below
      g.box([-.2, .42, 2.15], [1.3, .2, .26], C.dgrey, MAT(.6)); g.box([-.3, .53, 2.12], [.4, .04, .14], C.black, MAT(.4));
      for (let i = 0; i < 3; i++) g.box([-.8 + i * .14, .54, 2.2], [.06, .05, .06], [C.green, C.yellow, C.red][i], MAT(.8, Math.sin(G.t * (3 + i)) > 0 ? 3 : .5), I3, false);
      for (const s of [-1, 1]) g.box([s * .85, .08, 0], [.08, .08, 3.4], C.dgrey, MAT(.8));
      const rg = g.sub([0, 2.28, 0], rY(H.rotor)); for (let k = 0; k < 2; k++) rg.box([0, 0, 0], [.22, .04, 8.6], C.dgrey, MAT(.6), rY(k * Math.PI / 2), false);
      if (H.who && H.who.state === 'carried') { const A = H.who.app; figure(g.at([.4, .45, .9]), H.yaw, { pose: 'sit', jacket: A.jacket, pants: A.pants, skin: A.skin, helmet: A.helmet, head: 'helmet', goggle: A.goggle, glove: A.glove }); }
      return;
    }
    g.box([0, 1.2, 0], [1.6, 1.4, 3.0], R, M); g.box([0, .58, 0], [1.5, .14, 2.8], C.white, M);
    // the pilot, in the left seat (a patroller, helmet on)
    figure(g.at([-.4, .45, 1.0]), H.yaw, { pose: 'sit', jacket: C.red, pants: COL.pants, skin: SKIN[3 % SKIN.length], helmet: COL.helmet, head: 'helmet', goggle: COL.goggle, glove: COL.glove });
    g.sph([0, 1.3, 1.55], [1.5, 1.3, 1.3], C.glass, MAT(1, G.night ? 0.6 : 0, 3));
    for (const s of [-1, 1]) { g.box([s * .81, 1.35, -.2], [.02, .6, .6], C.white, MAT(.6)); g.box([s * .825, 1.35, -.2], [.02, .44, .14], R, MAT(.6)); g.box([s * .825, 1.35, -.2], [.02, .14, .44], R, MAT(.6)); }
    g.beam([0, 1.5, -1.4], [0, 1.9, -5.0], .32, R, M); g.box([0, 2.4, -4.9], [.12, 1.1, .7], R, M); g.box([0, 1.9, -4.9], [1.0, .08, .4], C.white, M);
    g.sub([.22, 2.1, -4.95], rX(H.rotor * 1.6)).box([0, 0, 0], [.04, 1.1, .12], C.dgrey, MAT(.7), I3, false);
    for (const s of [-1, 1]) { g.box([s * .85, .08, 0], [.08, .08, 3.4], C.dgrey, MAT(.8)); g.box([s * .7, .3, .8], [.06, .45, .06], C.dgrey, MAT(.8)); g.box([s * .7, .3, -.8], [.06, .45, .06], C.dgrey, MAT(.8)); }
    g.cyl([0, 2.05, 0], [.2, .35, .2], C.dgrey, MAT(.7));
    const rg = g.sub([0, 2.28, 0], rY(H.rotor));
    for (let k = 0; k < 2; k++) rg.box([0, 0, 0], [.22, .04, 8.6], C.dgrey, MAT(.6), rY(k * Math.PI / 2), false);   // (four blades)
    if (H.mode !== 'pad') { g.box([-.82, .7, .9], [.08, .08, .08], C.red, MAT(.8, 3), I3, false); g.box([.82, .7, .9], [.08, .08, .08], C.green, MAT(.8, 3), I3, false); }
    if (H.who && H.who.state === 'carried') { const A = H.who.app; figure(g.at([.4, .45, .9]), H.yaw, { pose: 'sit', jacket: A.jacket, pants: A.pants, skin: A.skin, helmet: A.helmet, head: 'helmet', goggle: A.goggle, glove: A.glove }); }
  }
  function drawPad() {
    const y = hAt(PAD[0], PAD[1]) + .03;
    ring([PAD[0], y, PAD[1]], 3.2, C.yellow, 0.4, 32);
    const g = new Grp([PAD[0], y, PAD[1]], rY(Math.PI / 2));
    g.box([-.7, 0, 0], [.25, .04, 2.2], C.yellow, MAT(.5), I3, false); g.box([.7, 0, 0], [.25, .04, 2.2], C.yellow, MAT(.5), I3, false); g.box([0, 0, 0], [1.4, .04, .25], C.yellow, MAT(.5), I3, false);
  }
  function drawDog() {
    const g = new Grp(dog.p, rY(dog.yaw)), M = MAT(.5), sit = dog.mode === 'sit', w = Math.sin(G.t * (sit ? 14 : 8)) * .5;
    if (sit) { g.box([0, .32, -.05], [.26, .34, .32], COL.dog, M, rX(-.6)); g.box([0, .38, .02], [.28, .18, .24], COL.vest, M, rX(-.6)); for (const x of [-.08, .08]) g.box([x, .14, .12], [.07, .28, .07], COL.dogD, M); g.beam([0, .14, -.25], [w * .3, .2, -.5], .06, COL.dog, M); }
    else {
      for (const [x, z, o] of [[-.09, .2, 0], [.09, .2, Math.PI], [-.09, -.2, Math.PI], [.09, -.2, 0]]) g.sub([x, .28, z], rX(Math.sin(dog.ph + o) * .6)).box([0, -.14, 0], [.07, .28, .07], COL.dogD, M);
      g.box([0, .36, 0], [.26, .22, .6], COL.dog, M); g.box([0, .4, 0], [.28, .14, .34], COL.vest, M); g.beam([0, .42, -.3], [w * .3, .55, -.5], .06, COL.dog, M);
    }
    const hy = sit ? .62 : .52, hz = sit ? .18 : .36, bark = sit && barkT > 1.3 ? .2 : 0;
    const h = g.sub([0, hy, hz], rX(-bark));
    if (sit) g.box([0, .46, -.02], [.08, .08, .08], C.azure, MAT(.8, Math.sin(G.t * 6) > 0 ? 3 : .4), I3, false);   // (the light on its vest)
    h.box([0, 0, 0], [.2, .2, .22], COL.dog, M); h.box([0, -.04, .14], [.12, .1, .12], COL.dogD, M); h.box([0, 0, .21], [.05, .05, .03], C.black, M);
    for (const x of [-.09, .09]) h.box([x, .04, -.04], [.06, .16, .1], COL.dogD, M, rZ(x > 0 ? -.3 : .3));
  }
  function draw(cam) {
    if (!ready) return;
    const VW = viewOf(cam), vis = (p, r) => sphereIn(VW.P, p, r);
    if (vis([PAD[0], hAt(PAD[0], PAD[1]), PAD[1]], 4)) drawPad();
    for (const c of crew) if (vis(add(c.p, [0, 1, 0]), 4)) drawCrew(c, VW.k / Math.max(1, len(sub(c.p, cam.pos))) < 6);
    if (vis(add(heli.p, [0, 1.5, 0]), 6)) drawHeli();
    if (dog.mode !== 'heli' && dog.mode !== 'aboard' && vis(dog.p, 1)) drawDog();
  }

  return { update, draw, tap, lights, send, rescueTarget, status, pilot, remote, get flying() { return PL.on; }, get all() { return { crew, heli, dog }; } };
})();
