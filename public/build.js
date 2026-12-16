// Brickslope builds: spend your stars to grow the resort.
//   🏗️ on the toy bar opens the shop: sixteen things to build, cheapest first
//     ⛄ a giant snowman that the passers-by wave at       🎄 a Christmas tree that lights up at night
//     🌭 a hot-dog stand where hungry guests queue          🏰 a snow castle with flags on its towers
//     🧊 an igloo café that cold guests go in to warm up   🧇 a waffle stand, for the hungry too
//     ⛸️ an ice rink on the pond, where guests skate       🧖 a sauna, for the cold, smoke from its chimney
//     🏂 a terrain park on Sunny Side: an arch, three jumps 🎠 a carousel that the guests ride round
//                                                          🎡 a Ferris wheel, turning slowly, lit at night
//     🏮 a lantern post, a warm light after dark           🛝 a slide for the children (even while the family waits)
//     🎺 a bandstand: a band plays, the guests dance        🗼 a lookout tower that guests climb for the view
//     🎈 a hot-air balloon that takes three guests up into the sky and back, every minute or so
//   You choose where it goes: tap the snow (the ring is green where it fits, red where it doesn't), turn it, then
//   build it there. Tap something built to move it somewhere else or take it away (your stars come back). The rink
//   and the park have their own places (the pond, Sunny Side) and there is one of each; the rest, as many as you like.
//   The toys from the toy bar (a fire, the music, a rope...) are moved and taken away the same way (free, though).
// The stars: every star ever collected on this device (app.js keeps the count) less what has been spent here.
// Playing together the builds are the server's, so everyone sees the same resort and anyone can move them (whoever
// has the stars builds); alone, this device keeps its own.
// Classic script, loaded after toys.js: game.js calls BUILD.init(), .doors(), .onIce(x, z); toys.js .placing,
// .placeTap(x, y), .card(id), .drawMarks(); net.js .sync(list).
'use strict';
const BUILD = (() => {
  const SPENT_KEY = 'brickslope.spent', OLD_KEY = 'brickslope.builds', LIST_KEY = 'brickslope.builds2';
  // r: how much room it takes (metres from its middle); fixed: its own place; at: where it went before it could be
  // moved (the first suggestion), [x, z, yaw]
  const LIST = [
    { id: 0, key: 'snowman', icon: '⛄', name: 'Giant snowman', price: 5, r: 2.2, at: [65, 59.5, -Math.PI / 2] },
    { id: 1, key: 'hotdog', icon: '🌭', name: 'Hot-dog stand', price: 10, r: 2.0, at: [58, 51.5, -1.53] },
    { id: 2, key: 'igloo', icon: '🧊', name: 'Igloo café', price: 15, r: 3.2, at: [30.5, 81.5, -Math.PI / 2], door: 3.4 },
    { id: 3, key: 'rink', icon: '⛸️', name: 'Ice rink', price: 20, fixed: true },
    { id: 4, key: 'park', icon: '🏂', name: 'Terrain park', price: 30, fixed: true },
    { id: 5, key: 'xmas', icon: '🎄', name: 'Christmas tree', price: 8, r: 1.9 },
    { id: 6, key: 'castle', icon: '🏰', name: 'Snow castle', price: 12, r: 3.0 },
    { id: 7, key: 'waffle', icon: '🧇', name: 'Waffle stand', price: 12, r: 2.0 },
    { id: 8, key: 'sauna', icon: '🧖', name: 'Sauna', price: 18, r: 2.4, door: 2.4 },
    { id: 9, key: 'carousel', icon: '🎠', name: 'Carousel', price: 25, r: 3.0 },
    { id: 10, key: 'wheel', icon: '🎡', name: 'Ferris wheel', price: 35, r: 3.2 },
    { id: 11, key: 'lantern', icon: '🏮', name: 'Lantern post', price: 3, r: 0.8 },
    { id: 12, key: 'slide', icon: '🛝', name: "Kids' slide", price: 14, r: 2.6 },
    { id: 13, key: 'stage', icon: '🎺', name: 'Bandstand', price: 22, r: 3.0 },
    { id: 14, key: 'tower', icon: '🗼', name: 'Lookout tower', price: 28, r: 2.2 },
    { id: 15, key: 'balloon', icon: '🎈', name: 'Hot-air balloon', price: 45, r: 3.3 },
  ];
  const KIND = (k) => LIST[k] || null;
  const POND = [26, 59.5];
  let spent = 0, mine = [], nextMine = 1, list = [], synced = false;
  const placed = new Map();   // build id -> {kind, x, z, yaw} as drawn
  try {
    spent = Math.max(0, +localStorage.getItem(SPENT_KEY) || 0);
    const l = JSON.parse(localStorage.getItem(LIST_KEY) || 'null');
    if (Array.isArray(l)) mine = l;
    else { const m = +localStorage.getItem(OLD_KEY) || 0; mine = LIST.filter((b) => m & (1 << b.id)).map((b) => ({ kind: b.id, x: b.at ? b.at[0] : 0, z: b.at ? b.at[1] : 0, yaw: b.at ? b.at[2] : 0 })); }
    mine.forEach((b, i) => { b.id = i + 1; }); nextMine = mine.length + 1;
  } catch { /* no storage */ }
  const saveMine = () => { try { localStorage.setItem(LIST_KEY, JSON.stringify(mine.map(({ id, ...b }) => b))); } catch { /* no storage */ } };
  const total = () => (HOOKS.starTotal ? HOOKS.starTotal() : G.stars);
  const wallet = () => Math.max(0, total() - spent);
  const spend = (n) => { spent = Math.max(0, spent + n); try { localStorage.setItem(SPENT_KEY, String(spent)); } catch { /* no storage */ } showStars(); };
  const has = (key) => list.some((b) => KIND(b.kind)?.key === key);
  const together = () => NET.online;

  // where one stands (the rink and the park: their own places)
  function spotOf(b) {
    const L = KIND(b.kind);
    if (L.key === 'rink') return POND;
    if (L.key === 'park') { const P = G.paths.find((q) => q.name === 'Sunny Side'); return pathAt(P, 0.55 * P.len).p; }
    return [b.x, b.z];
  }
  // put one on the snow (permanent toys: toys.js draws them and the guests use them); fresh: just built, with
  // fireworks; moved: pops up in its new place
  function place(b, fresh, moved = false) {
    const L = KIND(b.kind); if (!L) return;   // (a kind from a newer server)
    const age = fresh || moved ? 0 : 9, o = { build: b.id, age };
    if (L.key === 'snowman') TOYS.addPerm('snowman', b.x, b.z, b.yaw, Object.assign({ big: 2.4, col: C.red }, o));
    else if (L.key === 'rink') TOYS.addPerm('rink', POND[0], POND[1], 0, o);
    else if (L.key === 'park') {
      const P = G.paths.find((q) => q.name === 'Sunny Side');
      const a0 = pathAt(P, 0.12 * P.len);
      TOYS.addPerm('arch', a0.p[0], a0.p[1], Math.atan2(a0.d[0], a0.d[1]), Object.assign({ w: P.w * 2 + 1.5 }, o));
      [0.3, 0.55, 0.8].forEach((f, i) => { const a = pathAt(P, f * P.len), lat = (i - 1) * P.w * 0.3, n = [-a.d[1], a.d[0]]; TOYS.addPerm('ramp', a.p[0] + n[0] * lat, a.p[1] + n[1] * lat, Math.atan2(a.d[0], a.d[1]), Object.assign({ age: age + i * 0.25 * (fresh ? -1 : 0) }, o)); });
    } else TOYS.addPerm(L.key, b.x, b.z, b.yaw, o);
    if (L.door) G.doors = null;
    placed.set(b.id, { kind: b.kind, x: b.x, z: b.z, yaw: b.yaw });
    const s = spotOf(b), p = [s[0], hAt(s[0], s[1]), s[1]];
    if (moved) { TOYS.puff(add(p, [0, 0.5, 0]), 20, 2.5, 3); emit('place', p); }
    if (fresh) {
      TOYS.puff(add(p, [0, 0.5, 0]), 30, 3, 3.5);
      emit('place', p);
      setTimeout(() => { TOYS.show(p, 6); emit('yay', null); }, 700);
      toast(`🎉 ${tr('New: {what}!', { what: tr(L.name) })}`);
    }
  }
  function unplace(id) { const was = placed.get(id); TOYS.removeBuilt(id); placed.delete(id); if (was && KIND(was.kind)?.door) G.doors = null; }

  // what is built: the server's when playing together, else this device's. New ones pop up (not the ones already
  // there when this device joined), moved ones go and come up in their new place, taken away ones melt
  function apply(l, fresh) {
    const want = new Map(l.map((b) => [b.id, b]));
    for (const id of [...placed.keys()]) if (!want.has(id)) unplace(id);
    for (const b of l) {
      const was = placed.get(b.id);
      if (!was) place(b, fresh);
      else if (was.kind !== b.kind || Math.abs(was.x - b.x) > .01 || Math.abs(was.z - b.z) > .01 || Math.abs(was.yaw - b.yaw) > .01) { unplace(b.id); place(b, false, true); }
    }
    list = l.map((b) => ({ ...b }));
    if (P && P.id != null && !want.has(P.id)) cancel();   // (taken away by someone else while being moved here)
    if (C1 && C1.id != null && !want.has(C1.id)) closeCard();
    if (!$('shop').hidden) shop();
  }
  function init() { apply(mine, false); showStars(); }
  // a snapshot (net.js)
  let lastSig = '';
  function sync(l) { const sig = JSON.stringify(l); if (sig === lastSig && synced) return; lastSig = sig; apply(l, synced); synced = true; }

  // ---------- choosing where it goes ----------
  // P: what is being placed: {kind, id (null: a new one), x, z, yaw, ok, ghost (the toys shown there)}
  let P = null;
  const drop = (t) => { const i = TOYS.items.indexOf(t); if (i >= 0) TOYS.items.splice(i, 1); };   // (a toys snapshot may have made a new list)
  function fits(kind, x, z, skip) {
    const L = KIND(kind), r = L.r || 2;
    if (!TOYS.okGround(x, z)) return false;
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; if (!TOYS.okGround(x + Math.sin(a) * r * 0.8, z + Math.cos(a) * r * 0.8)) return false; }
    if (onRails(x, z, r + 1) || stationAt(x, z, r) >= 0) return false;
    return !list.some((b) => b.id !== skip && !KIND(b.kind)?.fixed && Math.hypot(b.x - x, b.z - z) < r + (KIND(b.kind)?.r || 2) - 0.4);
  }
  // (a toy being moved: where the toys put one for a tap there, snapped to a run for some; P.sp)
  function showGhost() {
    P.ghost.forEach(drop);
    const extra = { build: -1, age: 9, ghost: true };
    if (P.toy) {
      const sp = TOYS.spotAt(P.toy.kind, P.x, P.z, P.yaw, P.toy);
      P.ok = !sp.why; P.why = sp.why; P.sp = sp;
      P.ghost = [TOYS.addPerm(P.toy.kind, P.ok ? sp.x : P.x, P.ok ? sp.z : P.z, P.ok ? sp.yaw : P.yaw, Object.assign({ col: P.toy.col }, extra))];
    } else {
      const L = KIND(P.kind);
      P.ghost = [L.key === 'snowman' ? TOYS.addPerm('snowman', P.x, P.z, P.yaw, Object.assign({ big: 2.4, col: C.red }, extra)) : TOYS.addPerm(L.key, P.x, P.z, P.yaw, extra)];
      P.ok = fits(P.kind, P.x, P.z, P.id); P.why = tr('🙅 Not there: it needs open, flat snow');
    }
    $('placeOk').disabled = !P.ok;
  }
  function startPlace(kind, id, x, z, yaw, toy = null) {
    if (P) cancel();
    if (TOYS.tool) TOYS.setTool(TOYS.tool);
    closeCard(); open(false);
    P = { kind, id, x, z, yaw, toy, ok: false, ghost: [] };
    if (id != null) for (const t of TOYS.items) if (t.perm && t.build === id) t.hide = true;   // (the one being moved: shown where it will go)
    if (toy) toy.hide = true;
    const turns = !toy || TOYS.FREE_YAW.has(toy.kind);   // (a rope, a jump, a snow gun: the run says which way)
    $('placeL').hidden = $('placeR').hidden = !turns;
    $('placeMsg').textContent = tr('👆 Tap where it should go');
    $('placeOk').textContent = tr(id == null && !toy ? '✓ Build here' : '✓ Move here');
    $('placeBar').hidden = false;
    showGhost();
    if (!toy) flyTo([x, hAt(x, z), z], 12);   // (a toy: tapped, so on screen already)
  }
  function placeTap(sx, sy) {
    const p = TOYS.groundAt(sx, sy); if (!p) return true;
    P.x = p[0]; P.z = p[2]; showGhost();
    if (!P.ok) toast(P.why);
    emit('place', null);
    return true;
  }
  function turn(d) { if (!P) return; P.yaw += d * Math.PI / 4; showGhost(); emit('place', null); }
  function done() {
    P.ghost.forEach(drop);
    if (P.id != null) for (const t of TOYS.items) if (t.perm && t.build === P.id) t.hide = false;
    if (P.toy) P.toy.hide = false;
    P = null; $('placeBar').hidden = true;
  }
  function cancel() { if (P) done(); }
  function confirm() {
    if (!P || !P.ok) { if (P) toast(P.why); return; }
    if (P.toy) { const t = P.toy, sp = P.sp; done(); TOYS.moveToy(t, sp); return; }
    const { kind, id, x, z, yaw } = P, L = KIND(kind);
    if (id == null) {
      if (wallet() < L.price) { toast(tr('⭐ {n} more stars to build that!', { n: L.price - wallet() })); return; }
      done(); spend(L.price);
      if (NET.build({ kind, x, z, yaw })) return;   // (together: the server builds it, and the next snapshot brings it)
      mine.push({ id: nextMine++, kind, x, z, yaw }); saveMine(); apply(mine, true);
    } else {
      done();
      if (NET.buildMove(id, x, z, yaw)) return;
      const b = mine.find((o) => o.id === id); if (b) Object.assign(b, { x, z, yaw }); saveMine(); apply(mine, false);
      toast(`📍 ${tr('{what} has moved', { what: tr(L.name) })}`);
    }
  }
  // the ring round what is being placed: green where it fits, red where it doesn't
  function drawMarks() {
    // (a toy that went while it was picked or being moved: melted, taken away on another device)
    if (C1 && C1.toy && !TOYS.items.includes(C1.toy)) closeCard();
    if (P && P.toy && !TOYS.items.includes(P.toy)) cancel();
    if (!P) return;
    const r = P.toy ? 1.3 : KIND(P.kind).r || 2, col = P.ok ? C.green : C.red, n = P.toy ? 12 : 20;
    const at = P.toy && P.ok ? P.sp : P, Px = at.x, Pz = at.z, Pyaw = at.yaw;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + G.t * 0.5, x = Px + Math.sin(a) * r, z = Pz + Math.cos(a) * r; W.box([x, hAt(x, z) + .08, z], [.42, .1, .2], col, MAT(.5, .8), rY(a), false); }
    // an arrow for the way it faces
    const f = [Math.sin(Pyaw), Math.cos(Pyaw)], ax = Px + f[0] * (r + .7), az = Pz + f[1] * (r + .7);
    W.cone([ax, hAt(ax, az) + .2, az], [.5, .6, .5], col, MAT(.5, .8), m3mul(rY(Pyaw), rX(Math.PI / 2)), false);
  }

  // ---------- a tap on something built: move it, or take it away ----------
  // C1: what the card is for: {id} something built, or {toy} a toy put down from the toy bar
  let C1 = null;
  const TOY_NAME = { snowman: ['⛄', 'Snowman'], ramp: ['🛹', 'Jump'], cocoa: ['☕', 'Cocoa'], bonfire: ['🔥', 'Bonfire'], speaker: ['🎵', 'Music'], rope: ['🚧', 'Rope'], cannon: ['🌨️', 'Snow gun'] };
  function showCard(icon, name, movable) {
    $('bcardName').textContent = `${icon} ${tr(name)}`;
    $('bcardMove').hidden = !movable;
    $('bcard').hidden = false;
  }
  function card(id) {
    const b = list.find((o) => o.id === id); if (!b || P) return;
    const L = KIND(b.kind); if (!L) return;
    C1 = { id }; showCard(L.icon, L.name, !L.fixed);
  }
  function cardToy(t) {
    if (P || !TOY_NAME[t.kind]) return;
    C1 = { toy: t }; showCard(...TOY_NAME[t.kind], true);
  }
  function closeCard() { C1 = null; $('bcard').hidden = true; }
  function moveIt() {
    if (C1 && C1.toy) { const t = C1.toy; return startPlace(null, null, t.p[0], t.p[2], t.yaw, t); }
    const b = C1 && list.find((o) => o.id === C1.id); if (!b) return closeCard(); startPlace(b.kind, b.id, b.x, b.z, b.yaw);
  }
  function removeIt() {
    if (C1 && C1.toy) { const t = C1.toy; closeCard(); TOYS.takeAway(t); return; }   // (the toys are free: nothing back)
    const b = C1 && list.find((o) => o.id === C1.id); closeCard(); if (!b) return;
    const L = KIND(b.kind);
    spend(-L.price);
    toast(`🗑️ ${tr('Taken away: ⭐ {n} back', { n: L.price })}`);
    if (NET.buildDel(b.id)) return;
    mine = mine.filter((o) => o.id !== b.id); saveMine(); apply(mine, false);
  }

  // ---------- the shop ----------
  function showStars() { if (HOOKS.showStars) HOOKS.showStars(); const el = $('shopStars'); if (el) el.textContent = `⭐ ${wallet()}`; }
  // a new one: the fixed ones are built in their place straight away; the rest start where they first stood, or
  // in the middle of the view, for you to choose
  function buy(L) {
    if (L.fixed && has(L.key)) { const b = list.find((o) => o.kind === L.id), s = spotOf(b); open(false); flyTo([s[0], hAt(s[0], s[1]), s[1]], 10, () => card(b.id)); return; }
    if (wallet() < L.price) { toast(tr('⭐ {n} more stars to build that!', { n: L.price - wallet() })); return; }
    if (L.fixed) {
      spend(L.price); open(false);
      const b = { kind: L.id, x: 0, z: 0, yaw: 0 }, s = spotOf(b);
      flyTo([s[0], hAt(s[0], s[1]), s[1]], L.key === 'park' ? 16 : 10, () => {
        if (NET.build(b)) return;
        mine.push({ id: nextMine++, ...b }); saveMine(); apply(mine, true);
      });
      return;
    }
    let [x, z, yaw] = L.at && fits(L.id, L.at[0], L.at[1], null) ? L.at : [G.iso.target[0], G.iso.target[2], G.iso.yaw + Math.PI];
    startPlace(L.id, null, x, z, yaw);
  }
  function shop() {
    const el = $('shopList');
    el.innerHTML = '';
    for (const L of [...LIST].sort((a, b) => a.price - b.price)) {   // (cheapest first)
      const n = list.filter((b) => b.kind === L.id).length, done1 = L.fixed && n > 0, can = wallet() >= L.price;
      const c = document.createElement('button');
      c.className = 'sc' + (done1 ? ' built' : can ? '' : ' dear');
      c.innerHTML = `<span class="si"></span><span class="sn"></span><span class="sp"></span>`;
      c.querySelector('.si').textContent = L.icon;
      c.querySelector('.sn').textContent = tr(L.name) + (n && !L.fixed ? ` ×${n}` : '');
      c.querySelector('.sp').textContent = done1 ? tr('✅ Built') : `⭐ ${L.price}`;
      c.setAttribute('aria-label', `${tr(L.name)}, ${done1 ? tr('✅ Built') : `${L.price} ⭐`}`);
      c.onclick = () => buy(L);
      el.appendChild(c);
    }
    showStars();
  }
  function open(on) {
    $('shop').hidden = !on; $('buildBtn').setAttribute('aria-pressed', String(on));
    if (on) { cancel(); closeCard(); if (TOYS.tool) TOYS.setTool(TOYS.tool); shop(); emit('place', null); }
  }

  // ---------- for the rest of the game ----------
  // the igloos' and saunas' doors, with the lodge's and the huts' (cold guests go in to warm up)
  function doors() {
    const out = [];
    for (const b of list) { const L = KIND(b.kind); if (!L || !L.door) continue; const x = b.x + Math.sin(b.yaw) * L.door, z = b.z + Math.cos(b.yaw) * L.door; out.push([x, hAt(x, z), z]); }
    return out;
  }
  // the pond's ice: slippery on foot (whether the rink is built or not)
  const onIce = (x, z) => x >= 23 && x < 29 && z >= 57 && z < 62;

  function wire() {
    $('buildBtn').onclick = () => open($('shop').hidden);
    $('shopX').onclick = () => open(false);
    $('placeOk').onclick = confirm;
    $('placeX').onclick = cancel;
    $('placeL').onclick = () => turn(-1);
    $('placeR').onclick = () => turn(1);
    $('bcardMove').onclick = moveIt;
    $('bcardDel').onclick = removeIt;
    $('bcardX').onclick = closeCard;
    addEventListener('langchange', () => { if (!$('shop').hidden) shop(); });
  }
  // (the view leaves the overview: nothing is being placed or picked any more)
  function leaveOverview() { cancel(); closeCard(); }
  return { init, wire, sync, open, doors, onIce, has, card, cardToy, placeTap, drawMarks, leaveOverview, get placing() { return !!P; }, get spent() { return spent; }, get wallet() { return wallet(); }, LIST, refresh: showStars };
})();
