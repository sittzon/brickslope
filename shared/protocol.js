// Brickslope together: the messages between the server (server.js) and each device (public/net.js), on fieldkit's
// wire codec. The same file runs in Node and in the browser (served at /shared/, beside /fieldkit/).
//
// What is shared: the toys on the snow, what was built with stars, the weather, the time of day, the world (island or mainland), fireworks, snowballs,
// the missions, every player's own skier, and the vehicle each player drives (helicopter, snowcat, snowmobile, train: where
// it is, so it is in the same place everywhere). What is not: the resort's other guests, which each device simulates
// for itself. Every device builds the same 180
// guests from the same seed, so "riding guest 37" is enough to show a friend as that guest everywhere.
//
// A device is the authority on its own skier (there is nothing to win, so nothing to cheat at): it sends where the
// skier is ~15 times a second, and the server passes everyone on in its 20 snapshots a second (fieldkit deltas
// against what each device confirmed).
import { Writer } from '../fieldkit/wire/codec.js';

export const VERSION = 11;           // bump when a message changes, or the runs, lifts or timetables all devices share: an old page is told to reload
export const TICK_RATE = 20, TICK_MS = 1000 / TICK_RATE, SNAPSHOT_EVERY = 1;
export const MAX_PLAYERS = 8, MAX_TOYS = 12, MAX_MISSIONS = 4, MAX_BUILDS = 32;

// device -> server
export const C = { HELLO: 1, STATE: 2, TOY: 3, FIREWORKS: 4, WEATHER: 5, ACK: 6, PING: 7, MISSION: 8, MISSION_DO: 9, TIME: 16, UNTOY: 17, WORLD: 18, SNOWBALL: 19, BUILD: 20, BUILD_MOVE: 21, BUILD_DEL: 22 };
// server -> device (snapshot and delta are framed by fieldkit's SnapshotSession)
export const S = { WELCOME: 10, SNAPSHOT: 11, DELTA: 12, EVENTS: 13, PONG: 14, KICK: 15 };
// events
export const E = { FIREWORKS: 1, TAKEN: 2, JOINED: 3, LEFT: 4, MISSION_DO: 5, VTAKEN: 6, SNOWBALL: 7 };

// who a player is: an animal and a colour, so nobody has to read or type a name
export const ANIMALS = ['🦊', '🐻', '🐼', '🐸', '🐧', '🐰', '🦁', '🐯'];
export const ANIMAL_NAMES = ['Fox', 'Bear', 'Panda', 'Frog', 'Penguin', 'Bunny', 'Lion', 'Tiger'];
export const COLORS = ['#F97316', '#3B82F6', '#22C55E', '#EAB308', '#EC4899', '#A855F7', '#14B8A6', '#EF4444'];
export const TOY_KINDS = ['snowman', 'ramp', 'cocoa', 'bonfire', 'speaker', 'rope', 'cannon'];
export const WEATHERS = ['day', 'snow'];
export const WORLDS = ['isle', 'land'];   // (255 on the wire: nobody has picked one yet)
// the time of day: a loop of DAY_S seconds on the server's clock, plus an offset (the time button moves it), sent in
// fiftieths of a second
export const DAY_S = 720, DAY_START = 112;
export const HATS = ['party', 'crown', 'top', 'antlers'];
// what a player is doing (low 3 bits; the lift's index above them). VIEW: looking at the overview, x y z where the
// camera looks; DRIVE: driving a vehicle, x y z yaw the vehicle's
export const POSE = { NONE: 0, SKI: 1, STAND: 2, LIFT: 3, TRAIN: 4, WALK: 5, VIEW: 6, DRIVE: 7 };
// the vehicle a player drives (veh), and which of its kind (vi: a snowcat's id, a snowmobile's, a train's index)
export const VEH = { NONE: 0, HELI: 1, CAT: 2, SLED: 3, TRAIN: 4 };
export const VEH_KINDS = [null, 'heli', 'cat', 'sled', 'train'];
// on foot with a pulka (sleds.js): WALK with this above the low 3 bits (sitting on it, or pulling it behind)
export const PULKA = { SIT: 1, PULL: 2 };

const TAU = Math.PI * 2;
const angle = (a) => Math.round(((a % TAU) + TAU) % TAU / TAU * 65535);
const unangle = (u) => u / 65535 * TAU;

// a player's skier: guest -1 when the player is looking at the overview. On a lift, which chair and seat: the lifts
// run on the server's clock, so that chair is in the same place on every device. push: how hard they push with the
// poles (0-1); each device swings the arms itself, so only the strength travels. Driving: veh and vi, its pitch (a) and
// bank (b) in hundredths of a radian, a train's place along its track (ts, metres) and the speed (m/s).
const i8 = (v) => Math.max(-127, Math.min(127, Math.round(v || 0)));
export function writeState(w, s) {
  w.u16(s.guest + 1).pos(s.x).pos(s.y).pos(s.z).u16(angle(s.yaw)).u8(Math.round(Math.max(0, Math.min(7.9, s.jy)) * 32)).u8(s.pose).u8(s.hat < 0 ? 255 : s.hat).u16(s.stars)
    .u8(s.chair == null || s.chair < 0 ? 255 : s.chair).u8(s.seat || 0).u8(s.seats || 0).u8(Math.round(Math.max(0, Math.min(1, s.push || 0)) * 255))
    .u8(s.veh || 0).u8(s.vi || 0).u8(i8((s.a || 0) * 100) & 255).u8(i8((s.b || 0) * 100) & 255).u16(Math.round(Math.max(0, Math.min(1310, s.ts || 0)) * 50)).u8(Math.round(Math.max(0, Math.min(25.5, Math.abs(s.v || 0))) * 10));
}
const s8 = (u) => (u > 127 ? u - 256 : u) / 100;
export function readState(r) {
  const guest = r.u16() - 1, x = r.pos(), y = r.pos(), z = r.pos(), yaw = unangle(r.u16()), jy = r.u8() / 32, pose = r.u8(), hat = r.u8(), stars = r.u16();
  const chair = r.u8(), seat = r.u8(), seats = r.u8(), push = r.u8() / 255;
  const veh = r.u8(), vi = r.u8(), a = s8(r.u8()), b = s8(r.u8()), ts = r.u16() / 50, v = r.u8() / 10;
  return { guest, x, y, z, yaw, jy, pose, hat: hat === 255 ? -1 : hat, stars, chair: chair === 255 ? -1 : chair, seat, seats, push, veh, vi, a, b, ts, v };
}
export const stateMessage = (s) => { const w = new Writer(48).u8(C.STATE); writeState(w, s); return w.bytes(); };

export function writeToy(w, t) { w.u16(t.id).u8(t.kind).pos(t.x).pos(t.z).u16(angle(t.yaw)).u8(t.col); }
export function readToy(r) { return { id: r.u16(), kind: r.u8(), x: r.pos(), z: r.pos(), yaw: unangle(r.u16()), col: r.u8() }; }
export const toyMessage = (t) => { const w = new Writer(16).u8(C.TOY).u8(t.kind).pos(t.x).pos(t.z).u16(angle(t.yaw)).u8(t.col); return w.bytes(); };
export const readToyRequest = (r) => ({ kind: r.u8(), x: r.pos(), z: r.pos(), yaw: unangle(r.u16()), col: r.u8() });
// taking a toy away (a rope, to open the run again), by its id
export const untoyMessage = (id) => new Writer(3).u8(C.UNTOY).u16(id).bytes();

// a snowball: where it left the hand and how fast it flies (the server passes it on with who threw it)
export const snowballMessage = (p, v) => new Writer(13).u8(C.SNOWBALL).pos(p[0]).pos(p[1]).pos(p[2]).pos(v[0]).pos(v[1]).pos(v[2]).bytes();
export const fireworksMessage = (x, y, z, n) => new Writer(10).u8(C.FIREWORKS).pos(x).pos(y).pos(z).u8(n).bytes();
// Built with stars (build.js's list of kinds): each one where it was put and which way it faces; it can be moved and
// taken away again. The ice rink (3) and the terrain park (4) have their own places, and there is one of each.
export const BUILD_ONCE = [3, 4];
export function writeBuild(w, b) { w.u16(b.id).u8(b.kind).pos(b.x).pos(b.z).u16(angle(b.yaw)); }
export function readBuild(r) { return { id: r.u16(), kind: r.u8(), x: r.pos(), z: r.pos(), yaw: unangle(r.u16()) }; }
export const buildMessage = (b) => new Writer(8).u8(C.BUILD).u8(b.kind).pos(b.x).pos(b.z).u16(angle(b.yaw)).bytes();
export const readBuildRequest = (r) => ({ kind: r.u8(), x: r.pos(), z: r.pos(), yaw: unangle(r.u16()) });
export const buildMoveMessage = (id, x, z, yaw) => new Writer(9).u8(C.BUILD_MOVE).u16(id).pos(x).pos(z).u16(angle(yaw)).bytes();
export const buildDelMessage = (id) => new Writer(3).u8(C.BUILD_DEL).u16(id).bytes();
export const weatherMessage = (w) => new Writer(2).u8(C.WEATHER).u8(w).bytes();
export const worldMessage = (w) => new Writer(2).u8(C.WORLD).u8(w).bytes();
const dayU = (s) => Math.round((((s % DAY_S) + DAY_S) % DAY_S) * 50) % (DAY_S * 50);
export const timeMessage = (off) => new Writer(3).u8(C.TIME).u16(dayU(off)).bytes();
export const readTime = (r) => r.u16() / 50;
export const helloMessage = (token) => new Writer(64).u8(C.HELLO).u8(VERSION).str(token).bytes();

// Missions: a plan (missions.js: the kind, places and guests, as JSON of at most 255 bytes) and its parts (1-8); the
// server numbers it and keeps which parts are done (a bit each)
export const missionMessage = (plan, parts) => { const w = new Writer(300).u8(C.MISSION).u8(parts); w.str(JSON.stringify(plan)); return w.bytes(); };
export const missionDoMessage = (id, part) => new Writer(4).u8(C.MISSION_DO).u16(id).u8(part).bytes();
export const planParts = (plan) => (plan && plan.k === 'slide' && Array.isArray(plan.v) ? Math.min(8, Math.max(1, plan.v.length)) : 1);

// The snapshot body: the receiving player's id, then the part shared by all (written once a tick):
//   u8 weather, u8 world (255 none yet), u16 time of day offset, u8 builds, builds..., u8 toys, toys..., u8 missions, missions: u16 id, u8 done parts, str plan,
//   u8 players, players: u8 id, u8 slot (animal), state
export function writeCommon(w, world) {
  const bs = world.builds || [];
  w.u8(world.weather).u8(world.world).u16(dayU(world.dayOff)).u8(bs.length);
  for (const b of bs) writeBuild(w, b);
  w.u8(world.toys.length);
  for (const t of world.toys) writeToy(w, t);
  w.u8(world.missions.length);
  for (const m of world.missions) w.u16(m.id).u8(m.mask).str(m.plan);
  const ps = [...world.players.values()].filter((p) => p.conn || p.grace);
  w.u8(ps.length);
  for (const p of ps) { w.u8(p.id).u8(p.slot); writeState(w, p.state); }
}
export function readSnapshot(r) {
  const tick = r.u32(), me = r.u8(), weather = r.u8(), world = r.u8(), dayOff = r.u16() / 50, builds = [], toys = [], missions = [], players = new Map();
  for (let n = r.u8(); n > 0; n--) builds.push(readBuild(r));
  for (let n = r.u8(); n > 0; n--) toys.push(readToy(r));
  for (let n = r.u8(); n > 0; n--) { const id = r.u16(), mask = r.u8(), text = r.str(); let plan = null; try { plan = JSON.parse(text); } catch { /* a bad plan: skipped */ } if (plan) missions.push({ id, mask, plan }); }
  for (let n = r.u8(); n > 0; n--) { const id = r.u8(), slot = r.u8(); players.set(id, { id, slot, ...readState(r) }); }
  return { tick, me, weather, world, dayOff, builds, toys, missions, players };
}
