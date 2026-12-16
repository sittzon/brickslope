// Playing together: this device's link to the shared resort (resort.js on the server), on fieldkit's Connection
// (reconnect with backoff, resume by token, clock sync, delta snapshots rebuilt and confirmed). The messages are in
// /shared/protocol.js.
//
// Shared: toys, weather, the time of day, the world, fireworks, missions, each player's skier and the vehicle each one
// drives (sent from here ~15 times a second, drawn for the others between two snapshots, a little in the past, so it
// moves smoothly), and where a player looks on the overview (so they can be found on the map). Not shared: the other guests; every
// device runs its own. The player with the lowest id plans the missions for everyone (missions.js).
//
// It fills in game.js's NET (toy, fireworks, weather) while connected; without a server (a plain static host, or
// offline) the page never connects and the game plays alone, as before.
import { Connection } from '/fieldkit/client/connection.js';
import { Writer } from '/fieldkit/wire/codec.js';
import { TICK_MS, SNAPSHOT_EVERY, S, E, POSE, PULKA, VEH_KINDS, ANIMALS, ANIMAL_NAMES, COLORS, TOY_KINDS, WEATHERS, WORLDS, HATS, helloMessage, stateMessage, toyMessage, untoyMessage, fireworksMessage, snowballMessage, buildMessage, buildMoveMessage, buildDelMessage, weatherMessage, worldMessage, timeMessage, missionMessage, missionDoMessage, planParts, readSnapshot } from '/shared/protocol.js';

const $ = (id) => document.getElementById(id);
const lerp = (a, b, t) => a + (b - a) * t;
const lerpAngle = (a, b, t) => { const d = ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return a + d * t; };

class ResortNet extends Connection {
  constructor(handlers) { super(handlers, { types: { welcome: S.WELCOME, snapshot: S.SNAPSHOT, delta: S.DELTA, pong: S.PONG }, tickMs: TICK_MS, snapshotEvery: SNAPSHOT_EVERY, tokenKey: 'brickslope.token' }); }
  hello() { return helloMessage(this.token); }
  readWelcome(r) { return { id: r.u8(), tick: r.u32(), token: r.str(), slot: r.u8(), fresh: !!r.u8(), back: r.left > 0 ? !!r.u8() : false }; }
  ackMessage(tick) { return new Writer(5).u8(6).u32(tick).bytes(); }
  pingMessage() { return new Writer(9).u8(7).f64(performance.now()).bytes(); }
  message(type, r) {
    if (type === S.EVENTS) {
      r.u32();
      for (let n = r.u16(); n > 0; n--) {
        const kind = r.u8();
        if (kind === E.FIREWORKS) this.h.fireworks([r.pos(), r.pos(), r.pos()], r.u8());
        else if (kind === E.SNOWBALL) { const id = r.u8(), slot = r.u8(); this.h.snowball(id, slot, [r.pos(), r.pos(), r.pos()], [r.pos(), r.pos(), r.pos()]); }
        else if (kind === E.TAKEN) this.h.taken(r.u16());
        else if (kind === E.VTAKEN) this.h.vtaken(r.u8(), r.u8());
        else if (kind === E.JOINED || kind === E.LEFT) this.h.joined(kind === E.JOINED, r.u8());
        else if (kind === E.MISSION_DO) { r.u16(); r.u8(); this.h.helped(r.u8()); }
      }
    } else if (type === S.KICK) { this.h.kicked(r.str()); this.fail(); }
  }
}

export function startNet() {
  let me = { id: 0, slot: -1 }, last = null, sendT = 0, weatherHeld = 0, timeHeld = 0, worldHeld = 0, toysHeld = 0, firstMissions = true;
  const riders = new Map();   // player id -> the guest they ride here
  const drivers = new Map();  // player id -> 'kind:i', the vehicle they drive here
  let friends = [];           // everyone else, where they are now (for the labels, the map and the friends row)
  const who = (slot) => ({ animal: ANIMALS[slot], name: tr(ANIMAL_NAMES[slot]), color: COLORS[slot] });

  const net = new ResortNet({
    status: (state, attempt, delay) => { TELEMETRY.log('net', state, attempt ? `attempt ${attempt}` : '', delay ? `retry in ${Math.round(delay)} ms` : ''); NET.online = state === 'open'; showState(state); },
    welcome: (w) => {
      me = { id: w.id, slot: w.slot };
      TELEMETRY.log('net', `welcome id ${w.id} ${ANIMAL_NAMES[w.slot]}${w.back ? ' (back as the same player)' : w.resumed ? ' (a new player after a drop)' : ''}, resort ${G ? 'built' : 'not built yet'}`);
      NET.online = true; showState('open');
      try { sessionStorage.removeItem('brickslope.reloaded'); } catch { /* none */ }   // (first: fieldkit says 'open' only after this returns, so nothing below may leave it unsaid)
      firstMissions = true;
      if (w.fresh) toysHeld = performance.now() + 2000;
      try {
        MISSIONS.reset();   // the shared missions take over from this device's own
        toast(tr('You are {animal}', { animal: `${ANIMALS[w.slot]} ${tr(ANIMAL_NAMES[w.slot])}` }));
        // a server that never had toys gets this device's (and the snow isn't emptied while they are on their way)
        if (w.fresh) for (const t of TOYS.items) if (TOY_KINDS.includes(t.kind)) net.send(toyMessage({ kind: TOY_KINDS.indexOf(t.kind), x: t.p[0], z: t.p[2], yaw: t.yaw, col: Math.max(0, JACK.indexOf(t.col)) }));
      } catch (e) { console.warn('[net] welcome', e); }
    },
    snapshot: (r) => {
      const snap = readSnapshot(r);
      net.pushSnapshot(snap);
      last = snap;
      if (!G) return;   // (the resort is still being built)
      if (snap.toys.length || performance.now() > toysHeld) TOYS.sync(snap.toys.map((t) => ({ id: t.id, kind: TOY_KINDS[t.kind], x: t.x, z: t.z, yaw: t.yaw, col: JACK[t.col] || JACK[0] })));
      if (performance.now() > weatherHeld && WEATHERS[snap.weather] !== G.lookName) setWeather(WEATHERS[snap.weather], false);
      if (performance.now() > timeHeld && Math.abs(snap.dayOff - G.dayOff) > 0.05) setDayOff(snap.dayOff, false);
      // the world: everyone on the same one (a server nobody has picked one on gets this device's)
      if (snap.world === 255) { if (performance.now() > worldHeld) { worldHeld = performance.now() + 1500; net.send(worldMessage(Math.max(0, WORLDS.indexOf(G.world)))); } }
      else if (performance.now() > worldHeld && WORLDS[snap.world] && WORLDS[snap.world] !== G.world) { setWorld(WORLDS[snap.world]); toast(tr(G.world === 'isle' ? '🏝️ Everyone is on the island' : '🏔️ Everyone is on the mainland')); }
      MISSIONS.sync(snap.missions, firstMissions); firstMissions = false;
      BUILD.sync(snap.builds);
      showFriends(snap);
    },
    fireworks: (p, n) => TOYS.show(p, n),
    snowball: (id, slot, p, v) => { if (id !== me.id && G) SNOWBALLS.foreign(p, v, slot, id); },
    taken: (guest) => { if (G.sel && G.sel.id === guest && (G.mode === 'fps' || G.mode === 'enter')) { leave(); toast(tr("That's {friend}'s skier!", { friend: friendOn(guest) || '🙂' })); } },
    vtaken: (veh, vi) => { const s = DRIVE.netState(); if (s && s.veh === veh && s.vi === vi) { leave(); toast(tr('🎮 {friend} is driving it!', { friend: NET.driverOf(VEH_KINDS[veh], vi) || '🙂' })); } },
    helped: (slot) => { if (slot !== me.slot) toast(`${ANIMALS[slot]} ${tr('helped!')}`); },
    joined: (yes, slot) => { if (slot !== me.slot) toast(tr(yes ? '{animal} joined!' : '{animal} left', { animal: ANIMALS[slot] })); },
    kicked: (why) => {
      TELEMETRY.log('net', `kicked: ${why}`); NET.online = false; showState('alone');
      // this page is older than the server: once, a reload brings the new one (not again, if the cache still has the old)
      if (why === 'old') {
        let tried = false; try { tried = sessionStorage.getItem('brickslope.reloaded') === '1'; sessionStorage.setItem('brickslope.reloaded', '1'); } catch { /* none */ }
        toast(tr('✨ A new version: reloading…'));
        if (!tried) setTimeout(() => location.reload(), 1500);
      }
    },
    disconnected: (code) => { TELEMETRY.log('net', `disconnected, code ${code}`); NET.online = false; release(); unDrive(); friends = []; },
  });

  // ---------- what the game calls while connected ----------
  NET.toy = (t) => { if (!NET.online) return false; net.send(toyMessage({ kind: TOY_KINDS.indexOf(t.kind), x: t.x, z: t.z, yaw: t.yaw, col: Math.max(0, JACK.indexOf(t.col)) })); return true; };
  NET.untoy = (id) => { if (!NET.online) return false; net.send(untoyMessage(id)); return true; };
  // built with stars: put down ({kind, x, z, yaw}), moved and taken away, for everyone
  NET.build = (b) => { if (!NET.online) return false; net.send(buildMessage(b)); return true; };
  NET.buildMove = (id, x, z, yaw) => { if (!NET.online) return false; net.send(buildMoveMessage(id, x, z, yaw)); return true; };
  NET.buildDel = (id) => { if (!NET.online) return false; net.send(buildDelMessage(id)); return true; };
  NET.snowball = (p, v) => { if (!NET.online) return false; net.send(snowballMessage(p, v)); return true; };
  NET.animal = (slot) => ANIMALS[slot] || '🙂';
  NET.fireworks = (p, n) => { if (!NET.online) return false; net.send(fireworksMessage(p[0], p[1], p[2], n)); return true; };
  NET.weather = (w) => { if (!NET.online) return; weatherHeld = performance.now() + 1500; net.send(weatherMessage(Math.max(0, WEATHERS.indexOf(w)))); };
  NET.world = (w) => { if (!NET.online) return; worldHeld = performance.now() + 1500; net.send(worldMessage(Math.max(0, WORLDS.indexOf(w)))); };
  // who drives that vehicle, if a friend does: their animal (else null)
  NET.driverOf = (kind, i) => {
    if (!NET.online || !last) return null;
    const veh = VEH_KINDS.indexOf(kind);
    for (const p of last.players.values()) if (p.id !== me.id && (p.pose & 7) === POSE.DRIVE && p.veh === veh && p.vi === i) return ANIMALS[p.slot];
    return null;
  };
  NET.friends = () => friends;
  NET.time = (off) => { if (!NET.online) return; timeHeld = performance.now() + 1500; net.send(timeMessage(off)); };
  NET.friendOf = (g) => g.remote || null;
  NET.mission = (plan) => { if (!NET.online) return false; net.send(missionMessage(plan, planParts(plan))); return true; };
  NET.missionDo = (id, part) => { if (NET.online) net.send(missionDoMessage(id, part)); };
  // the planner: alone, this device; together, the player with the lowest id
  NET.leader = () => !NET.online || !last || Math.min(...last.players.keys()) === me.id;
  // the server's clock in seconds (the lifts run on it), once it is known
  NET.clock = () => (net.state === 'open' && net.offset !== null ? net.serverTick() * TICK_MS / 1000 : null);
  const friendOn = (guest) => { for (const [id, g] of riders) if (g.id === guest) { const p = last?.players.get(id); return p ? ANIMALS[p.slot] : null; } return null; };

  // ---------- my skier, out ----------
  function myState() {
    const g = G.sel, riding = g && (G.mode === 'fps' || G.mode === 'enter');
    const d = DRIVE.netState();
    if (d) return { guest: -1, x: d.p[0], y: d.p[1], z: d.p[2], yaw: d.yaw, jy: 0, pose: POSE.DRIVE, hat: -1, stars: G.stars, veh: d.veh, vi: d.vi, a: d.a, b: d.b, ts: d.ts, v: d.v };
    if (!riding) { const t = G.iso.target; return { guest: -1, x: t[0], y: t[1], z: t[2], yaw: 0, jy: 0, pose: POSE.VIEW, hat: -1, stars: G.stars }; }
    const pose = g.state === 'player' ? (G.pl.sled && g.sled ? POSE.WALK | ((g.sled.sit ? PULKA.SIT : PULKA.PULL) << 3) : G.pl.walk ? POSE.WALK : POSE.SKI) : g.state === 'lift' ? POSE.LIFT | ((g.lift || 0) << 3) : g.state === 'train' ? POSE.TRAIN : POSE.STAND;
    const c = g.state === 'lift' && g.chair;
    return { guest: g.id, x: g.pos[0], y: g.pos[1], z: g.pos[2], yaw: g.yaw, jy: G.pl.jy || 0, push: g.state === 'player' ? G.pl.pushK || 0 : 0, pose, hat: HATS.indexOf(g.app.hat), stars: G.stars,
      chair: c ? c.ci : -1, seat: c ? c.riders.indexOf(g) : 0, seats: c ? c.riders.length : 0 };
  }

  // ---------- friends' skiers, in: each one takes over the guest it rides, drawn a little in the past ----------
  function release(keep = new Set()) {
    for (const [id, g] of riders) if (!keep.has(id)) { g.remote = null; g.rv = 0; g.jy = 0; g.push = 0; g.walking = false; g.sled = null; riders.delete(id); releaseToAI(g); }
  }
  // ---------- friends' vehicles, in: the vehicle goes where their device says (game.js vehRemote) ----------
  function unDrive(keep = new Set()) {
    for (const [id, key] of drivers) if (!keep.has(id)) { const [kind, i] = key.split(':'); drivers.delete(id); try { vehRemote(kind, Number(i), null, null); } catch (e) { console.warn(e); } }
  }
  function drive(id, pa, pb, k, dt) {
    const kind = VEH_KINDS[pb.veh];
    if (!kind) return false;
    const key = `${kind}:${pb.vi}`, was = drivers.get(id);
    if (was && was !== key) unDrive(new Set([...drivers.keys()].filter((x) => x !== id)));
    drivers.set(id, key);
    const p = pa && (pa.pose & 7) === POSE.DRIVE && pa.veh === pb.veh && pa.vi === pb.vi ? pa : pb, kk = p === pb ? 0 : k;
    let ts = pb.ts; if (p !== pb && Math.abs(pb.ts - p.ts) < 50) ts = lerp(p.ts, pb.ts, kk);
    const st = { p: [lerp(p.x, pb.x, kk), lerp(p.y, pb.y, kk), lerp(p.z, pb.z, kk)], yaw: lerpAngle(p.yaw, pb.yaw, kk), a: lerp(p.a, pb.a, kk), b: lerp(p.b, pb.b, kk), ts, v: pb.v };
    try { vehRemote(kind, pb.vi, st, who(pb.slot)); } catch (e) { console.warn(e); }
    return st;
  }
  const VEH_ICON = { heli: '🚁', cat: '🚜', sled: '🛷', train: '🚂' };

  function frame(dt) {
    if (net.state !== 'open') return;
    if ((sendT -= dt) <= 0) { sendT = 1 / 15; net.send(stateMessage(myState())); }
    const s = net.sample(net.serverTick() - net.interpDelay());
    if (!s) return;
    const [a, b, t] = s, keep = new Set(), keepV = new Set(), list = [];
    for (const [id, pb] of b.players) {
      if (id === me.id) continue;
      const pose = pb.pose & 7, pa = a.players.get(id);
      if (pose === POSE.DRIVE) {
        const st = drive(id, pa, pb, t, dt);
        if (st) { keepV.add(id); list.push({ id, slot: pb.slot, ...who(pb.slot), p: st.p, icon: VEH_ICON[VEH_KINDS[pb.veh]], what: 'drive', h: VEH_KINDS[pb.veh] === 'heli' ? 3.6 : 3 }); }
        continue;
      }
      if (pose === POSE.VIEW || pb.guest < 0) {
        const q = pa && (pa.pose & 7) === POSE.VIEW ? pa : pb;
        list.push({ id, slot: pb.slot, ...who(pb.slot), p: [lerp(q.x, pb.x, t), lerp(q.y, pb.y, t), lerp(q.z, pb.z, t)], icon: '👀', what: 'view', h: 0 });
        continue;
      }
      const p = pa && pa.guest === pb.guest ? pa : pb, k = p === pb ? 0 : t;
      const g = G.guests[pb.guest];
      if (!g || g === G.sel) continue;
      keep.add(id);
      const was = riders.get(id);
      if (was && was !== g) { was.remote = null; releaseToAI(was); }
      if (!g.remote) { unqueue(g); leaveTrain(g); if (g.chair) { g.chair.riders = g.chair.riders.filter((x) => x !== g); g.chair = null; } g.toy = null; g.hiding = false; }
      riders.set(id, g);
      g.remote = { id, animal: ANIMALS[pb.slot], color: COLORS[pb.slot] };
      const x = lerp(p.x, pb.x, k), z = lerp(p.z, pb.z, k);
      g.rv = Math.hypot(x - g.pos[0], z - g.pos[2]) / Math.max(dt, 1e-3);
      g.pos = [x, lerp(p.y, pb.y, k), z]; g.yaw = lerpAngle(p.yaw, pb.yaw, k); g.jy = lerp(p.jy, pb.jy, k);
      // their poles: the strength comes from their device, the stroke itself runs here
      g.push = lerp(p.push || 0, pb.push || 0, k); g.pushPh = g.push > 0.02 ? ((g.pushPh || 0) + dt * 1.4) % 1 : 0;
      g.walking = pose === POSE.WALK;
      // on a pulka (or pulling one): theirs, not one off this device's rack
      const pk = pose === POSE.WALK ? pb.pose >> 3 : 0;
      if (pk) g.walking = false;
      g.sled = pk ? { col: SLEDS.COLS[pb.slot % SLEDS.COLS.length], i: -1, sit: pk === PULKA.SIT } : null; g.sledMv = g.rv > 0.3;
      g.state = pose === POSE.LIFT ? 'lift' : pose === POSE.SKI || pose === POSE.WALK ? 'player' : pose === POSE.TRAIN ? 'train' : 'queue'; g.ready = true;   // (on the train: in the seat their device reports, which is where the train is here too)
      if (pose === POSE.LIFT) {   // in the chair their device reports, which is in the same place here
        g.lift = pb.pose >> 3;
        const lf = G.lifts[g.lift], c = lf && lf.chairs[pb.chair];
        if (c) {   // the seat their device gave them, kept for them here (this device's riders take the others)
          const seat = Math.min(pb.seat, lf.T.seats - 1);
          (c.friends || (c.friends = new Map())).set(g, { seat, t: G.t });
          seatOn(g, c, seat, lf.T.seats); g.jy = 0; g.rv = 0;
        }
      }
      g.app.hat = HATS[pb.hat] ?? null;
      list.push({ id, slot: pb.slot, ...who(pb.slot), p: g.pos, g, icon: pose === POSE.LIFT ? '🚡' : pose === POSE.TRAIN ? '🚂' : pose === POSE.WALK ? ((pb.pose >> 3) ? '🛷' : '🚶') : '⛷️', what: 'ride', h: 2.4 + (g.jy || 0) });
    }
    release(keep);
    unDrive(keepV);
    friends = list.sort((x, y) => x.slot - y.slot);
    // following a friend (a tap on them in the friends row): the overview keeps them in the middle; a drag lets go
    const I = G.iso, fo = I.follow && I.follow.friend;
    if (fo) { const f = friends.find((x) => x.id === fo); if (!f) I.follow = null; else { I.follow.p = f.p; if (G.mode === 'iso' && !I.fly) I.target = I.target.map((v, j) => v + (f.p[j] - v) * Math.min(1, dt * 3)); } }
  }

  // ---------- the friends row and ⚙️ ----------
  let friendsKey = '';
  function showFriends(snap) {
    const list = [...snap.players.values()].sort((x, y) => x.slot - y.slot);
    const key = list.length > 1 ? list.map((p) => `${p.id}:${p.slot}:${p.guest}`).join(',') : '';
    if (key === friendsKey) return;
    friendsKey = key;
    $('friends').innerHTML = key ? list.map((p) => { const n = tr(ANIMAL_NAMES[p.slot]), t = p.id === me.id ? tr('You are {animal}', { animal: n }) : tr('Find {friend}', { friend: n }); return `<span class="fr${p.id === me.id ? ' me' : ''}" data-id="${p.id}" style="--c:${COLORS[p.slot]}" title="${t}" aria-label="${t}">${ANIMALS[p.slot]}</span>`; }).join('') : '';
  }
  $('friends').addEventListener('click', (e) => {   // tap a friend: look at where they ride
    const el = e.target.closest('[data-id]'), f = el && friends.find((x) => x.id === Number(el.dataset.id));
    if (!f) return;
    if (G.mode === 'iso') { flyTo(f.p, Math.min(G.iso.halfGoal, 12), () => { G.iso.follow = { friend: f.id, p: f.p }; }); toast(tr('Find {friend}', { friend: `${f.animal} ${f.name}` })); }
    else toast(`${f.animal} ${f.name}: ${tr('{n} m away', { n: Math.round(Math.hypot(f.p[0] - camPos()[0], f.p[2] - camPos()[2])) })}`);
  });
  function showState(state) {
    const el = $('netState');
    if (state === 'open') { el.dataset.t = 'Play together'; $('netHelp').hidden = false; }
    else if (state === 'alone') { el.dataset.t = 'Playing alone'; $('netHelp').hidden = true; $('friends').innerHTML = ''; friendsKey = ''; }
    else el.dataset.t = 'Connecting…';
    I18N.apply($('netBox'));
  }

  // only when the page came from Brickslope's own server (a static copy has no /api/lan): then join
  fetch('/api/lan', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((lan) => {
    if (!lan) return;
    TELEMETRY.log('net', `server found, ${lan.players} playing; connecting`);
    $('netAddr').textContent = (lan.addresses && lan.addresses[0]) || location.origin;
    net.connect('');
  }).catch(() => {});
  // the build the server runs, at the foot of ⚙️ (a static copy has none)
  fetch('/api/status', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((st) => {
    const b = st && st.build; if (!b || !b.short) return;
    TELEMETRY.log('boot', `server build ${b.short}`);
    const el = $('build'); el.textContent = `build ${b.branch ? `${b.branch} · ` : ''}${b.short}`; el.title = b.commit; el.hidden = false;
  }).catch(() => {});
  const camPos = () => (G.mode === 'drive' ? DRIVE.pos() : G.sel ? G.sel.pos : G.iso.target);
  return { net, frame, riders };
}
