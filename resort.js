// The shared resort: what every device playing together sees the same. On fieldkit's server parts: a
// SnapshotSession per device (snapshots as deltas against what it confirmed, events, backpressure) and a fixed 20 Hz
// loop. The messages are in shared/protocol.js.
//
//   toys      put down by anyone, taken away by anyone (a rope); at most MAX_TOYS, the oldest melts first; kept in a
//             file when one is given
//   weather   changed by anyone, for everyone
//   world     the island or the mainland: picked by anyone, for everyone (the first device to join brings its own)
//   builds    what has been built with stars: each one's kind, place and facing (moved and taken away too), kept with the toys
//   time      of day: the server's clock plus an offset anyone can move (the time button), for everyone
//   players   up to MAX_PLAYERS, each an animal; a device reports its own skier and the server passes it on, and
//             tells a device whose skier someone else already rides (E.TAKEN), or whose vehicle someone else already
//             drives (E.VTAKEN)
//   missions  planned by one device (the leader), kept here with the parts done; ended 15 s after the last part,
//             or after 10 minutes
//   events    fireworks, snowballs (and who threw them), joined, left, a part of a mission done (and by whom)
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { Reader, Writer } from './fieldkit/wire/codec.js';
import { EventQueue, SnapshotSession, createNetStats } from './fieldkit/server/session.js';
import { VERSION, MAX_PLAYERS, MAX_TOYS, MAX_MISSIONS, C, S, E, TOY_KINDS, WEATHERS, WORLDS, POSE, DAY_START, readState, readToyRequest, readTime, writeCommon, planParts, TICK_RATE, MAX_BUILDS, BUILD_ONCE, readBuildRequest } from './shared/protocol.js';

// where the first five builds stood when each had one fixed place (a file from before keeps them there): [x, z, yaw]
const OLD_SPOTS = [[65, 59.5, -Math.PI / 2], [58, 51.5, -1.53], [30.5, 81.5, -Math.PI / 2], [26, 59.5, 0], [0, 0, 0]];

const TYPES = { events: S.EVENTS, snapshot: S.SNAPSHOT, delta: S.DELTA };
const NOBODY = { guest: -1, x: 0, y: 0, z: 0, yaw: 0, jy: 0, pose: POSE.NONE, hat: -1, stars: 0, chair: -1, seat: 0, seats: 0, push: 0, veh: 0, vi: 0, a: 0, b: 0, ts: 0, v: 0 };
// a dropped device (an iPad asleep, a page in the background) stays on the others' screens for SHOW_MS, then out of
// sight; it may come back as the same player, the same animal, without a word to the others, for GRACE_MS
const SHOW_MS = 10000, GRACE_MS = 3 * 60000;

export class Resort {
  constructor({ toysFile = null, log = () => {}, telemetry = null, showMs = SHOW_MS, graceMs = GRACE_MS } = {}) {
    this.showMs = showMs; this.graceMs = graceMs;
    this.tick = 0; this.players = new Map(); this.nextId = 1; this.nextToy = 1;
    this.toys = []; this.builds = []; this.nextBuild = 1; this.weather = 0; this.world = 255; this.dayOff = DAY_START; this.seeded = false; this.missions = []; this.nextMission = 1;
    this.events = new EventQueue(256); this.stats = createNetStats(); this.common = new Writer(1024);
    this.toysFile = toysFile; this.log = log; this.saveTimer = null;
    this.tel = (kind, fields) => telemetry?.server(kind, fields);   // (what the server sees of each connection: telemetry.js)
    if (toysFile) this.load();
  }

  // ---------- toys on disk (a restart keeps the snowmen) ----------
  load() {
    try {
      const d = JSON.parse(readFileSync(this.toysFile, 'utf8'));
      this.toys = (d.toys || []).slice(-MAX_TOYS).map((t) => ({ ...t, id: this.nextToy++ }));
      // (sky: sunny or snowing; an older file's weather had a sunset between them)
      this.weather = d.sky != null ? (WEATHERS[d.sky] ? d.sky : 0) : d.weather === 2 ? 1 : 0; this.seeded = !!d.seeded;
      // (builds: a list, or from before, a bit each in their old places)
      const bl = Array.isArray(d.builds) ? d.builds : OLD_SPOTS.flatMap(([x, z, yaw], k) => ((d.builds | 0) & (1 << k) ? [{ kind: k, x, z, yaw }] : []));
      this.builds = bl.slice(0, MAX_BUILDS).map((b) => ({ kind: b.kind | 0, x: +b.x || 0, z: +b.z || 0, yaw: +b.yaw || 0, id: this.nextBuild++ }));
      if (WORLDS[d.world]) this.world = d.world;
    } catch { /* none yet */ }
  }
  save() {
    if (!this.toysFile || this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      try { mkdirSync(dirname(this.toysFile), { recursive: true }); writeFileSync(this.toysFile, JSON.stringify({ seeded: this.seeded, sky: this.weather, builds: this.builds.map(({ id, ...b }) => b), world: this.world === 255 ? undefined : this.world, toys: this.toys.map(({ id, ...t }) => t) })); } catch (e) { this.log('[resort] could not save toys', e.message); }
    }, 1000);
    this.saveTimer.unref?.();
  }

  // ---------- players ----------
  freeSlot() { const used = new Set([...this.players.values()].map((p) => p.slot)); for (let i = 0; i < MAX_PLAYERS; i++) if (!used.has(i)) return i; return -1; }
  add(conn, slot) {
    const p = { id: this.nextId++, slot, conn, grace: false, token: randomBytes(8).toString('hex'), state: { ...NOBODY }, events: new EventQueue(32) };
    p.session = new SnapshotSession(conn, { types: TYPES, stats: this.stats });
    this.players.set(p.id, p);
    if (this.nextId > 250) this.nextId = 1;   // (ids are a byte on the wire)
    return p;
  }
  joinedEvent(p, kind) { this.events.push().u8(kind).u8(p.slot); }

  // ---------- the world ----------
  addToy(req) {
    if (!TOY_KINDS[req.kind]) return;
    this.toys.push({ id: this.nextToy++, kind: req.kind, x: req.x, z: req.z, yaw: req.yaw, col: req.col });
    while (this.toys.length > MAX_TOYS) this.toys.shift();
    if (this.nextToy > 65000) this.nextToy = 1;
    this.seeded = true; this.save();
  }

  // ---------- missions ----------
  addMission(text, parts) {
    if (this.missions.length >= MAX_MISSIONS || text.length > 255) return;
    let plan; try { plan = JSON.parse(text); } catch { return; }
    if (!plan || typeof plan.k !== 'string' || planParts(plan) !== parts) return;
    // (one snow slide at a time, and one of the other kinds: two leaders for a moment must not double them)
    const slide = plan.k === 'slide';
    if (this.missions.some((m) => !m.doneAt && (m.kind === 'slide') === slide)) return;
    this.missions.push({ id: this.nextMission++, kind: plan.k, plan: text, parts, mask: 0, born: this.tick, doneAt: 0 });
    if (this.nextMission > 65000) this.nextMission = 1;
  }
  missionDo(p, id, part) {
    const m = this.missions.find((x) => x.id === id);
    if (!m || part >= m.parts || (m.mask & (1 << part))) return;
    m.mask |= 1 << part;
    if (m.mask === (1 << m.parts) - 1) m.doneAt = this.tick;
    this.events.push().u8(E.MISSION_DO).u16(id).u8(part).u8(p.slot);
  }

  update() {
    this.tick++;
    this.missions = this.missions.filter((m) => (m.doneAt ? this.tick - m.doneAt < 15 * TICK_RATE : this.tick - m.born < 600 * TICK_RATE));
    if (!this.players.size) { this.events.reset(); return; }
    // the part every snapshot shares, written once
    const w = this.common.reset();
    writeCommon(w, this);
    const common = w.bytes().slice();
    for (const p of this.players.values()) {
      if (!p.conn) continue;
      p.session.flush(this.tick, this.events, p.events, (b) => b.u8(p.id), common);
    }
    this.events.reset();
  }

  message(p, data, conn) {
    const r = new Reader(data), type = r.u8();
    if (type === C.STATE) {
      const s = readState(r);
      // someone else already rides that guest: this device lets go of it
      if (s.guest >= 0 && [...this.players.values()].some((q) => q !== p && q.state.guest === s.guest)) { p.events.push().u8(E.TAKEN).u16(s.guest); s.guest = -1; s.pose = POSE.NONE; }
      // someone else already drives that vehicle (the one who had it first keeps it)
      if (s.veh && [...this.players.values()].some((q) => q !== p && q.state.veh === s.veh && q.state.vi === s.vi)) { p.events.push().u8(E.VTAKEN).u8(s.veh).u8(s.vi); s.veh = 0; s.pose = POSE.NONE; }
      p.state = s;
    } else if (type === C.TOY) this.addToy(readToyRequest(r));
    else if (type === C.UNTOY) { const id = r.u16(), i = this.toys.findIndex((t) => t.id === id); if (i >= 0) { this.toys.splice(i, 1); this.save(); } }
    else if (type === C.FIREWORKS) { const x = r.pos(), y = r.pos(), z = r.pos(), n = Math.min(12, r.u8()); this.events.push().u8(E.FIREWORKS).pos(x).pos(y).pos(z).u8(n); }
    else if (type === C.SNOWBALL) { const e = this.events.push().u8(E.SNOWBALL).u8(p.id).u8(p.slot); for (let i = 0; i < 6; i++) e.pos(r.pos()); }
    else if (type === C.MISSION) { const parts = r.u8(); this.addMission(r.str(), parts); }
    else if (type === C.MISSION_DO) { const id = r.u16(); this.missionDo(p, id, r.u8()); }
    else if (type === C.BUILD) {
      const b = readBuildRequest(r);
      if (b.kind < 64 && this.builds.length < MAX_BUILDS && !(BUILD_ONCE.includes(b.kind) && this.builds.some((o) => o.kind === b.kind))) { this.builds.push({ ...b, id: this.nextBuild++ }); this.save(); }
    } else if (type === C.BUILD_MOVE) { const id = r.u16(), x = r.pos(), z = r.pos(), yaw = r.u16() / 65535 * Math.PI * 2, b = this.builds.find((o) => o.id === id); if (b) { Object.assign(b, { x, z, yaw }); this.save(); } }
    else if (type === C.BUILD_DEL) { const id = r.u16(), i = this.builds.findIndex((o) => o.id === id); if (i >= 0) { this.builds.splice(i, 1); this.save(); } }
    else if (type === C.WEATHER) { const v = r.u8(); if (WEATHERS[v]) { this.weather = v; this.save(); } }
    else if (type === C.TIME) this.dayOff = readTime(r);
    else if (type === C.WORLD) { const v = r.u8(); if (WORLDS[v]) { this.world = v; this.save(); } }
    else if (type === C.ACK) p.session.ack(r.u32());
    else if (type === C.PING) conn.send(new Writer(17).u8(S.PONG).f64(r.f64()).f64(this.tick).bytes());
  }

  connect(conn, ip = '?') {
    let p = null; const born = Date.now();
    this.tel('open', { ip, players: this.players.size });
    conn.on('message', (data, binary) => {
      if (!binary) return conn.close(1003, 'binary only');
      try {
        if (p) return this.message(p, data, conn);
        const r = new Reader(data);
        if (r.u8() !== C.HELLO) { this.tel('refused', { ip, why: 'expected hello' }); return conn.close(4001, 'expected hello'); }
        const v = r.u8();
        if (v !== VERSION) { this.tel('refused', { ip, why: 'old page', version: v, want: VERSION }); conn.send(new Writer(16).u8(S.KICK).str('old').bytes()); return conn.close(4002, 'version'); }
        const token = r.str();
        p = [...this.players.values()].find((q) => q.token === token) || null;
        const resumed = !!p;
        if (p) { clearTimeout(p.hideTimer); clearTimeout(p.leaveTimer); }
        if (p) { p.conn = conn; p.grace = false; p.session = new SnapshotSession(conn, { types: TYPES, stats: this.stats }); }   // back after a drop
        else {
          const slot = this.freeSlot();
          if (slot < 0) { this.tel('refused', { ip, why: 'full', players: this.players.size }); conn.send(new Writer(16).u8(S.KICK).str('full').bytes()); return conn.close(4003, 'full'); }
          p = this.add(conn, slot);
          this.joinedEvent(p, E.JOINED);
        }
        this.tel(resumed ? 'resumed' : 'joined', { ip, id: p.id, animal: p.slot, players: this.players.size });
        // fresh: the server has never had toys, so this device may send the ones it has saved
        // (the last byte: back as the same player after a drop)
        conn.send(new Writer(64).u8(S.WELCOME).u8(p.id).u32(this.tick).str(p.token).u8(p.slot).u8(this.seeded ? 0 : 1).u8(resumed ? 1 : 0).bytes());
      } catch (e) { this.tel('bad message', { ip, id: p ? p.id : '-', error: e && e.message }); conn.close(4000, 'bad message'); }
    });
    conn.on('close', (code) => {
      this.tel('close', { ip, id: p ? p.id : '-', code, after: `${((Date.now() - born) / 1000).toFixed(1)}s`, stale: p && p.conn !== conn ? 1 : 0 });
      if (!p || p.conn !== conn) return;
      const gone = p; gone.conn = null; gone.grace = true;
      // (its vehicle goes back to its own driver at once: the device let go of it when it dropped, and nobody else may
      // take it while the player is held for GRACE_MS; the others see the player looking at where it was)
      if (gone.state.veh) gone.state = { ...gone.state, veh: 0, vi: 0, guest: -1, pose: POSE.VIEW };
      gone.hideTimer = setTimeout(() => { if (!gone.conn) gone.grace = false; }, this.showMs); gone.hideTimer.unref?.();
      gone.leaveTimer = setTimeout(() => { if (!gone.conn && this.players.get(gone.id) === gone) { this.players.delete(gone.id); this.joinedEvent(gone, E.LEFT); this.tel('left', { id: gone.id, animal: gone.slot, players: this.players.size }); } }, this.graceMs); gone.leaveTimer.unref?.();
    });
  }
}
