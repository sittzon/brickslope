// Playing together: this device's link to the shared resort (resort.js on the server), on fieldkit's Connection
// (reconnect with backoff, resume by token, clock sync, delta snapshots rebuilt and confirmed). The messages are in
// /shared/protocol.js.
//
// Shared: toys, weather, the time of day, fireworks, missions, and each player's skier (sent from here ~15 times a second, drawn for
// the others between two snapshots, a little in the past, so it moves smoothly). Not shared: the other guests; every
// device runs its own. The player with the lowest id plans the missions for everyone (missions.js).
//
// It fills in game.js's NET (toy, fireworks, weather) while connected; without a server (a plain static host, or
// offline) the page never connects and the game plays alone, as before.
import { Connection } from '/fieldkit/client/connection.js';
import { Writer } from '/fieldkit/wire/codec.js';
import { TICK_MS, SNAPSHOT_EVERY, S, E, POSE, ANIMALS, COLORS, TOY_KINDS, WEATHERS, HATS, helloMessage, stateMessage, toyMessage, untoyMessage, fireworksMessage, weatherMessage, timeMessage, missionMessage, missionDoMessage, planParts, readSnapshot } from '/shared/protocol.js';

const $ = (id) => document.getElementById(id);
const lerp = (a, b, t) => a + (b - a) * t;
const lerpAngle = (a, b, t) => { const d = ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return a + d * t; };

class ResortNet extends Connection {
  constructor(handlers) { super(handlers, { types: { welcome: S.WELCOME, snapshot: S.SNAPSHOT, delta: S.DELTA, pong: S.PONG }, tickMs: TICK_MS, snapshotEvery: SNAPSHOT_EVERY, tokenKey: 'brickslope.token' }); }
  hello() { return helloMessage(this.token); }
  readWelcome(r) { return { id: r.u8(), tick: r.u32(), token: r.str(), slot: r.u8(), fresh: !!r.u8() }; }
  ackMessage(tick) { return new Writer(5).u8(6).u32(tick).bytes(); }
  pingMessage() { return new Writer(9).u8(7).f64(performance.now()).bytes(); }
  message(type, r) {
    if (type === S.EVENTS) {
      r.u32();
      for (let n = r.u16(); n > 0; n--) {
        const kind = r.u8();
        if (kind === E.FIREWORKS) this.h.fireworks([r.pos(), r.pos(), r.pos()], r.u8());
        else if (kind === E.TAKEN) this.h.taken(r.u16());
        else if (kind === E.JOINED || kind === E.LEFT) this.h.joined(kind === E.JOINED, r.u8());
        else if (kind === E.MISSION_DO) { r.u16(); r.u8(); this.h.helped(r.u8()); }
      }
    } else if (type === S.KICK) { this.h.kicked(r.str()); this.fail(); }
  }
}

export function startNet() {
  let me = { id: 0, slot: -1 }, last = null, sendT = 0, weatherHeld = 0, timeHeld = 0, toysHeld = 0, firstMissions = true;
  const riders = new Map();   // player id -> the guest they ride here

  const net = new ResortNet({
    status: (state) => { NET.online = state === 'open'; showState(state); },
    welcome: (w) => {
      me = { id: w.id, slot: w.slot };
      NET.online = true;
      MISSIONS.reset(); firstMissions = true;   // the shared missions take over from this device's own
      toast(`${ANIMALS[w.slot]} ${tr('You are {animal}', { animal: ANIMALS[w.slot] })}`);
      // a server that never had toys gets this device's (and the snow isn't emptied while they are on their way)
      if (w.fresh) toysHeld = performance.now() + 2000;
      if (w.fresh) for (const t of TOYS.items) if (TOY_KINDS.includes(t.kind)) net.send(toyMessage({ kind: TOY_KINDS.indexOf(t.kind), x: t.p[0], z: t.p[2], yaw: t.yaw, col: Math.max(0, JACK.indexOf(t.col)) }));
    },
    snapshot: (r) => {
      const snap = readSnapshot(r);
      net.pushSnapshot(snap);
      last = snap;
      if (!G) return;   // (the resort is still being built)
      if (snap.toys.length || performance.now() > toysHeld) TOYS.sync(snap.toys.map((t) => ({ id: t.id, kind: TOY_KINDS[t.kind], x: t.x, z: t.z, yaw: t.yaw, col: JACK[t.col] || JACK[0] })));
      if (performance.now() > weatherHeld && WEATHERS[snap.weather] !== G.lookName) setWeather(WEATHERS[snap.weather], false);
      if (performance.now() > timeHeld && Math.abs(snap.dayOff - G.dayOff) > 0.05) setDayOff(snap.dayOff, false);
      MISSIONS.sync(snap.missions, firstMissions); firstMissions = false;
      showFriends(snap);
    },
    fireworks: (p, n) => TOYS.show(p, n),
    taken: (guest) => { if (G.sel && G.sel.id === guest && (G.mode === 'fps' || G.mode === 'enter')) { leave(); toast(tr("That's {friend}'s skier!", { friend: friendOn(guest) || '🙂' })); } },
    helped: (slot) => { if (slot !== me.slot) toast(`${ANIMALS[slot]} ${tr('helped!')}`); },
    joined: (yes, slot) => { if (slot !== me.slot) toast(tr(yes ? '{animal} joined!' : '{animal} left', { animal: ANIMALS[slot] })); },
    kicked: () => { NET.online = false; showState('alone'); },
    disconnected: () => { NET.online = false; release(); },
  });

  // ---------- what the game calls while connected ----------
  NET.toy = (t) => { if (!NET.online) return false; net.send(toyMessage({ kind: TOY_KINDS.indexOf(t.kind), x: t.x, z: t.z, yaw: t.yaw, col: Math.max(0, JACK.indexOf(t.col)) })); return true; };
  NET.untoy = (id) => { if (!NET.online) return false; net.send(untoyMessage(id)); return true; };
  NET.fireworks = (p, n) => { if (!NET.online) return false; net.send(fireworksMessage(p[0], p[1], p[2], n)); return true; };
  NET.weather = (w) => { if (!NET.online) return; weatherHeld = performance.now() + 1500; net.send(weatherMessage(Math.max(0, WEATHERS.indexOf(w)))); };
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
    if (!riding) return { guest: -1, x: 0, y: 0, z: 0, yaw: 0, jy: 0, pose: POSE.NONE, hat: -1, stars: G.stars };
    const pose = g.state === 'player' ? (G.pl.walk ? POSE.WALK : POSE.SKI) : g.state === 'lift' ? POSE.LIFT | ((g.lift || 0) << 3) : g.state === 'train' ? POSE.TRAIN : POSE.STAND;
    const c = g.state === 'lift' && g.chair;
    return { guest: g.id, x: g.pos[0], y: g.pos[1], z: g.pos[2], yaw: g.yaw, jy: G.pl.jy || 0, push: g.state === 'player' ? G.pl.pushK || 0 : 0, pose, hat: HATS.indexOf(g.app.hat), stars: G.stars,
      chair: c ? c.ci : -1, seat: c ? c.riders.indexOf(g) : 0, seats: c ? c.riders.length : 0 };
  }

  // ---------- friends' skiers, in: each one takes over the guest it rides, drawn a little in the past ----------
  function release(keep = new Set()) {
    for (const [id, g] of riders) if (!keep.has(id)) { g.remote = null; g.rv = 0; g.jy = 0; g.push = 0; g.walking = false; riders.delete(id); releaseToAI(g); }
  }
  function frame(dt) {
    if (net.state !== 'open') return;
    if ((sendT -= dt) <= 0) { sendT = 1 / 15; net.send(stateMessage(myState())); }
    const s = net.sample(net.serverTick() - net.interpDelay());
    if (!s) return;
    const [a, b, t] = s, keep = new Set();
    for (const [id, pb] of b.players) {
      if (id === me.id || pb.guest < 0) continue;
      const pa = a.players.get(id);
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
      const pose = pb.pose & 7;
      g.walking = pose === POSE.WALK;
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
    }
    release(keep);
  }

  // ---------- the friends row and ⚙️ ----------
  let friendsKey = '';
  function showFriends(snap) {
    const list = [...snap.players.values()].sort((x, y) => x.slot - y.slot);
    const key = list.length > 1 ? list.map((p) => `${p.id}:${p.slot}:${p.guest}`).join(',') : '';
    if (key === friendsKey) return;
    friendsKey = key;
    $('friends').innerHTML = key ? list.map((p) => `<span class="fr${p.id === me.id ? ' me' : ''}" data-id="${p.id}" style="--c:${COLORS[p.slot]}">${ANIMALS[p.slot]}</span>`).join('') : '';
  }
  $('friends').addEventListener('click', (e) => {   // tap a friend: look at where they ride
    const el = e.target.closest('[data-id]'), g = el && riders.get(Number(el.dataset.id));
    if (g && G.mode === 'iso') { flyTo(g.pos, Math.min(G.iso.halfGoal, 12)); }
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
    $('netAddr').textContent = (lan.addresses && lan.addresses[0]) || location.origin;
    net.connect('');
  }).catch(() => {});
  // the build the server runs, at the foot of ⚙️ (a static copy has none)
  fetch('/api/status', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((st) => {
    const b = st && st.build; if (!b || !b.short) return;
    const el = $('build'); el.textContent = `build ${b.branch ? `${b.branch} · ` : ''}${b.short}`; el.title = b.commit; el.hidden = false;
  }).catch(() => {});
  return { net, frame, riders };
}
