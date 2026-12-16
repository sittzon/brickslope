// Playing together, headless: two devices on fieldkit's Connection against a real server (Node's own WebSocket).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createGameServer } from '../server.js';
import { Connection } from '../fieldkit/client/connection.js';
import { Writer } from '../fieldkit/wire/codec.js';
import { TICK_MS, SNAPSHOT_EVERY, S, E, POSE, VEH, MAX_TOYS, worldMessage, helloMessage, stateMessage, toyMessage, untoyMessage, fireworksMessage, snowballMessage, buildMoveMessage, buildDelMessage, buildMessage, weatherMessage, timeMessage, DAY_START, missionMessage, missionDoMessage, readSnapshot } from '../shared/protocol.js';

class Device extends Connection {
  constructor(port) {
    super({ welcome: (w) => { this.welcomed = w; }, snapshot: (r) => { this.last = readSnapshot(r); }, status: () => {} },
      { types: { welcome: S.WELCOME, snapshot: S.SNAPSHOT, delta: S.DELTA, pong: S.PONG }, tickMs: TICK_MS, snapshotEvery: SNAPSHOT_EVERY, url: `ws://127.0.0.1:${port}/ws` });
    this.events = [];
  }
  hello() { return helloMessage(this.token); }
  readWelcome(r) { return { id: r.u8(), tick: r.u32(), token: r.str(), slot: r.u8(), fresh: !!r.u8(), back: !!r.u8() }; }
  ackMessage(tick) { return new Writer(5).u8(6).u32(tick).bytes(); }
  pingMessage() { return new Writer(9).u8(7).f64(performance.now()).bytes(); }
  message(type, r) {
    if (type !== S.EVENTS) return;
    r.u32();
    for (let n = r.u16(); n > 0; n--) {
      const kind = r.u8();
      if (kind === E.FIREWORKS) this.events.push({ kind, x: r.pos(), y: r.pos(), z: r.pos(), n: r.u8() });
      else if (kind === E.SNOWBALL) this.events.push({ kind, id: r.u8(), slot: r.u8(), p: [r.pos(), r.pos(), r.pos()], v: [r.pos(), r.pos(), r.pos()] });
      else if (kind === E.TAKEN) this.events.push({ kind, guest: r.u16() });
      else if (kind === E.VTAKEN) this.events.push({ kind, veh: r.u8(), vi: r.u8() });
      else if (kind === E.MISSION_DO) this.events.push({ kind, id: r.u16(), part: r.u8(), slot: r.u8() });
      else this.events.push({ kind, slot: r.u8() });
    }
  }
}
const until = async (what, ms = 3000) => { const end = Date.now() + ms; while (Date.now() < end) { const v = what(); if (v) return v; await new Promise((r) => setTimeout(r, 20)); } throw new Error('timed out'); };
const riding = (guest, x) => ({ guest, x, y: 2, z: 30, yaw: 1, jy: 0.5, pose: POSE.SKI, hat: 1, stars: 7, push: 0.6 });

test('two devices share toys, weather, the time of day, fireworks, snowballs and their skiers', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'brickslope-'));
  const srv = await createGameServer({ port: 0, host: '127.0.0.1', toysFile: join(dir, 'toys.json') });
  const a = new Device(srv.port), b = new Device(srv.port);
  try {
    a.connect(''); await until(() => a.welcomed);
    assert.equal(a.welcomed.fresh, true, 'a server that never had toys asks for them');
    b.connect(''); await until(() => b.welcomed);
    assert.notEqual(a.welcomed.slot, b.welcomed.slot, 'each player is a different animal');
    await until(() => a.events.some((e) => e.kind === E.JOINED && e.slot === b.welcomed.slot), 2000);   // (sent with the next tick)

    // a toy from one device shows up on the other
    a.send(toyMessage({ kind: 0, x: 20.5, z: 31.25, yaw: 1.2, col: 3 }));
    const toys = await until(() => b.last?.toys.length && b.last.toys);
    assert.equal(toys[0].kind, 0); assert.equal(toys[0].x, 20.5); assert.equal(toys[0].z, 31.25);

    // a toy taken away (a rope, to open its run) goes for everyone
    a.send(toyMessage({ kind: 5, x: 30, z: 30, yaw: 0, col: 0 }));
    const rope = await until(() => b.last.toys.find((t) => t.kind === 5));
    b.send(untoyMessage(rope.id));
    await until(() => !a.last.toys.some((t) => t.kind === 5));

    // at most MAX_TOYS: the oldest goes
    for (let i = 0; i < MAX_TOYS + 3; i++) a.send(toyMessage({ kind: 1, x: i, z: 40, yaw: 0, col: 0 }));
    await until(() => b.last.toys.length === MAX_TOYS && b.last.toys.every((t) => t.kind === 1));

    // weather, the time of day and fireworks
    b.send(weatherMessage(1));
    await until(() => a.last.weather === 1);
    b.send(weatherMessage(7));   // (no such weather: ignored)
    assert.equal(a.last.dayOff, DAY_START, 'the day starts mid-morning');
    a.send(timeMessage(-100.5));   // (an offset is kept round the day loop)
    await until(() => b.last.dayOff === 619.5);
    a.send(fireworksMessage(10, 5, 12, 7));
    const fw = await until(() => b.events.find((e) => e.kind === E.FIREWORKS));
    assert.deepEqual([fw.x, fw.y, fw.z, fw.n], [10, 5, 12, 7]);
    // what a builds with stars, b sees built, where it was put; the rink only once; moved, and taken away
    assert.deepEqual(b.last.builds, []);
    a.send(buildMessage({ kind: 3, x: 26, z: 59.5, yaw: 0 })); a.send(buildMessage({ kind: 0, x: 40.5, z: 30.25, yaw: 1.5 })); a.send(buildMessage({ kind: 3, x: 1, z: 1, yaw: 0 }));
    await until(() => b.last.builds.length === 2);
    const sm = b.last.builds.find((o) => o.kind === 0);
    assert.deepEqual([sm.x, sm.z, Math.round(sm.yaw * 100) / 100], [40.5, 30.25, 1.5]);
    a.send(buildMoveMessage(sm.id, 12, -8.5, 3));
    await until(() => b.last.builds.some((o) => o.id === sm.id && o.x === 12 && o.z === -8.5));
    a.send(buildDelMessage(sm.id));
    await until(() => b.last.builds.length === 1 && b.last.builds[0].kind === 3);
    // a snowball from a flies on b's screen too, with who threw it
    a.send(snowballMessage([20.5, 4.25, 30], [-12, 6.5, 3.75]));
    const sb = await until(() => b.events.find((e) => e.kind === E.SNOWBALL));
    assert.deepEqual([sb.p, sb.v], [[20.5, 4.25, 30], [-12, 6.5, 3.75]]);
    assert.notEqual(sb.id, [...b.last.players.keys()].find((id) => id === b.last.me), 'thrown by the other device');

    // a's skier, seen by b; b may not ride the same guest
    a.send(stateMessage(riding(37, 21)));
    const seen = await until(() => [...b.last.players.values()].find((p) => p.guest === 37));
    assert.equal(seen.slot, a.welcomed.slot); assert.equal(seen.x, 21); assert.equal(seen.stars, 7); assert.equal(seen.hat, 1);
    assert.ok(Math.abs(seen.push - 0.6) < 0.01, 'how hard they push with the poles');
    // on a lift: which chair and seat reach the others
    a.send(stateMessage({ ...riding(37, 21), pose: POSE.LIFT | (2 << 3), chair: 5, seat: 1, seats: 2 }));
    const sat = await until(() => [...b.last.players.values()].find((p) => p.guest === 37 && p.chair === 5));
    assert.equal(sat.pose >> 3, 2); assert.equal(sat.seat, 1); assert.equal(sat.seats, 2);
    b.send(stateMessage(riding(37, 50)));
    const taken = await until(() => b.events.find((e) => e.kind === E.TAKEN));
    assert.equal(taken.guest, 37);

    // missions: one device plans, both see it; a part done by one shows on the other, with who did it
    a.send(missionMessage({ k: 'slide', z: 1, v: [[12, 20, 30], [40, 21, 31]] }, 2));
    a.send(missionMessage({ k: 'slide', z: 2, v: [[13, 20, 30]] }, 1));   // (a second slide at once is refused)
    a.send(missionMessage({ k: 'seek', g: 7, x: 10, z: 11, y: 0 }, 1));
    const ms = await until(() => b.last.missions.length === 2 && b.last.missions);
    const slide = ms.find((m) => m.plan.k === 'slide');
    assert.deepEqual(slide.plan.v[1], [40, 21, 31]); assert.equal(slide.mask, 0);
    b.send(missionDoMessage(slide.id, 1));
    await until(() => a.last.missions.find((m) => m.id === slide.id)?.mask === 2);
    const helped = await until(() => a.events.find((e) => e.kind === E.MISSION_DO));
    assert.equal(helped.slot, b.welcomed.slot);
    b.send(missionDoMessage(slide.id, 1));   // (a part done twice counts once)
    a.send(missionDoMessage(slide.id, 0));
    await until(() => b.last.missions.find((m) => m.id === slide.id)?.mask === 3);

    // the toys outlive the server
    await new Promise((r) => setTimeout(r, 1200));
    const saved = JSON.parse(readFileSync(join(dir, 'toys.json'), 'utf8'));
    assert.equal(saved.toys.length, MAX_TOYS); assert.equal(saved.sky, 1); assert.equal(saved.seeded, true);
  } finally { a.close(); b.close(); await srv.close(); }
});

test('two devices share the world, the vehicles they drive and where they look', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'brickslope-'));
  const srv = await createGameServer({ port: 0, host: '127.0.0.1', toysFile: join(dir, 'toys.json') });
  const a = new Device(srv.port), b = new Device(srv.port);
  try {
    a.connect(''); b.connect(''); await until(() => a.welcomed && b.welcomed && a.last && b.last);
    // the world: nobody has picked one, then a's goes for everyone (and is kept)
    assert.equal(a.last.world, 255);
    a.send(worldMessage(1));
    await until(() => b.last.world === 1);
    b.send(worldMessage(9));   // (no such world: ignored)

    // a flies the helicopter: b sees where, tilted and banked
    const heli = { guest: -1, x: 40.5, y: 22.25, z: 31, yaw: 2, jy: 0, pose: POSE.DRIVE, hat: -1, stars: 3, veh: VEH.HELI, vi: 0, a: 0.12, b: -0.3, v: 9.5 };
    a.send(stateMessage(heli));
    const fly = await until(() => [...b.last.players.values()].find((p) => p.veh === VEH.HELI));
    assert.equal(fly.pose, POSE.DRIVE); assert.equal(fly.x, 40.5); assert.equal(fly.y, 22.25);
    assert.ok(Math.abs(fly.a - 0.12) < 0.006 && Math.abs(fly.b + 0.3) < 0.006 && Math.abs(fly.v - 9.5) < 0.06);
    // b may not take it too; a snowcat is fine
    b.send(stateMessage({ ...heli, x: 1 }));
    const vt = await until(() => b.events.find((e) => e.kind === E.VTAKEN));
    assert.deepEqual([vt.veh, vt.vi], [VEH.HELI, 0]);
    b.send(stateMessage({ ...heli, veh: VEH.CAT, vi: 1, a: -0.05, b: 0 }));
    await until(() => [...a.last.players.values()].find((p) => p.veh === VEH.CAT && p.vi === 1));
    // a train: where it is along the track
    a.send(stateMessage({ ...heli, veh: VEH.TRAIN, vi: 2, ts: 612.36, v: 7 }));
    const tr = await until(() => [...b.last.players.values()].find((p) => p.veh === VEH.TRAIN));
    assert.equal(tr.vi, 2); assert.ok(Math.abs(tr.ts - 612.36) < 0.02);

    // on the overview: where a looks
    a.send(stateMessage({ guest: -1, x: 12, y: 3, z: 44, yaw: 0, jy: 0, pose: POSE.VIEW, hat: -1, stars: 3 }));
    const look = await until(() => [...b.last.players.values()].find((p) => p.pose === POSE.VIEW && p.x === 12));
    assert.equal(look.z, 44);

    await new Promise((r) => setTimeout(r, 1200));
    assert.equal(JSON.parse(readFileSync(join(dir, 'toys.json'), 'utf8')).world, 1, 'the world outlives the server');
  } finally { a.close(); b.close(); await srv.close(); }
});

test('a dropped device stays the same player for a while, out of sight after a moment', async () => {
  const srv = await createGameServer({ port: 0, host: '127.0.0.1', grace: { showMs: 300, graceMs: 1500 } });
  const a = new Device(srv.port), b = new Device(srv.port);
  try {
    a.connect(''); b.connect(''); await until(() => a.welcomed && b.welcomed && a.last && b.last);
    assert.equal(b.welcomed.back, false);
    const slot = b.welcomed.slot, token = b.token, id = b.welcomed.id;
    // b drives the snowcat, then drops: a sees b let go of it at once, and may drive it itself
    const cat = { guest: -1, x: 20, y: 5, z: 30, yaw: 1, jy: 0, pose: POSE.DRIVE, hat: -1, stars: 0, veh: VEH.CAT, vi: 3, a: 0, b: 0, v: 2 };
    b.send(stateMessage(cat));
    await until(() => [...a.last.players.values()].find((p) => p.veh === VEH.CAT));
    b.close();
    const left = await until(() => [...a.last.players.values()].find((p) => p.id === id && !p.veh));
    assert.equal(left.pose, POSE.VIEW); assert.equal(left.x, 20);
    a.send(stateMessage({ ...cat, x: 21 }));
    await until(() => [...a.last.players.values()].find((p) => p.id === a.welcomed.id && p.veh === VEH.CAT));
    assert.ok(!a.events.some((e) => e.kind === E.VTAKEN), 'the dropped player no longer holds it');
    await until(() => a.last.players.size === 1, 2000);   // (out of sight after showMs)
    // back with the same token: the same player and animal, and nobody was told it left or joined again
    const b2 = new Device(srv.port); b2.token = token; b2.connect('');
    await until(() => b2.welcomed);
    assert.equal(b2.welcomed.back, true); assert.equal(b2.welcomed.id, id); assert.equal(b2.welcomed.slot, slot);
    await until(() => a.last.players.size === 2);
    assert.ok(!a.events.some((e) => e.kind === E.LEFT), 'no word of it leaving');
    // gone for good after graceMs
    b2.close();
    await until(() => a.events.some((e) => e.kind === E.LEFT && e.slot === slot), 3000);
  } finally { a.close(); b.close(); await srv.close(); }
});

test('the network address is offered to other devices', async () => {
  const srv = await createGameServer({ port: 0, host: '127.0.0.1' });
  try {
    const lan = await (await fetch(`http://127.0.0.1:${srv.port}/api/lan`)).json();
    assert.ok(Array.isArray(lan.addresses)); assert.equal(lan.players, 0);
    assert.equal((await fetch(`http://127.0.0.1:${srv.port}/shared/protocol.js`)).status, 200);
    assert.equal((await fetch(`http://127.0.0.1:${srv.port}/fieldkit/quality/governor.js`)).status, 200);
  } finally { await srv.close(); }
});
