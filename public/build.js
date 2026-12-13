// Brickslope builds: spend your stars to grow the resort.
//   🏗️ on the toy bar opens the shop: five things to build, each once, each in its own place, dearer as they go
//     ⛄ a giant snowman beside the lodge's terrace that the passers-by wave at
//     🌭 a hot-dog stand by the Summit Express, where hungry guests queue for a hot dog
//     🧊 an igloo café across the railway from the sledding hill, where cold guests go in to warm up
//     ⛸️ an ice rink on the pond (boards, lamps and flags), where guests come skating; on foot you slide on the ice
//     🏂 a terrain park on Sunny Side: an arch and three jumps in a row, for skiers and for you
//   Building one flies the camera there and it pops up out of the snow, with fireworks.
// The stars: every star ever collected on this device (app.js keeps the count) less what has been spent here.
// Playing together the builds are the server's, so everyone sees the same resort (whoever has the stars builds);
// alone, this device keeps its own.
// Classic script, loaded after toys.js: game.js calls BUILD.init(), .update(dt), .doors(), .onIce(x, z), .lights().
'use strict';
const BUILD = (() => {
  const SPENT_KEY = 'brickslope.spent', MINE_KEY = 'brickslope.builds';
  const LIST = [
    { id: 0, key: 'snowman', icon: '⛄', name: 'Giant snowman', price: 5 },
    { id: 1, key: 'hotdog', icon: '🌭', name: 'Hot-dog stand', price: 10 },
    { id: 2, key: 'igloo', icon: '🧊', name: 'Igloo café', price: 15 },
    { id: 3, key: 'rink', icon: '⛸️', name: 'Ice rink', price: 20 },
    { id: 4, key: 'park', icon: '🏂', name: 'Terrain park', price: 30 },
  ];
  const IGLOO = [30.5, 81.5], IGLOO_YAW = -Math.PI / 2, POND = [26, 59.5];
  let spent = 0, mine = 0, mask = 0, placed = 0, synced = false;
  try { spent = Math.max(0, +localStorage.getItem(SPENT_KEY) || 0); mine = +localStorage.getItem(MINE_KEY) || 0; } catch { /* no storage */ }
  const total = () => (HOOKS.starTotal ? HOOKS.starTotal() : G.stars);
  const wallet = () => Math.max(0, total() - spent);
  const has = (key) => !!(placed & (1 << LIST.find((b) => b.key === key).id));

  // where each one goes, and what it is made of (permanent toys: toys.js draws them and the guests use them)
  function spotOf(b) {
    if (b.key === 'snowman') return [65, 59.5];
    if (b.key === 'hotdog') return [58, 51.5];
    if (b.key === 'igloo') return IGLOO;
    if (b.key === 'rink') return POND;
    const P = G.paths.find((q) => q.name === 'Sunny Side'), a = pathAt(P, 0.55 * P.len);
    return a.p;
  }
  function place(b, fresh) {
    const age = fresh ? 0 : 9, o = { build: b.id, age };
    if (b.key === 'snowman') TOYS.addPerm('snowman', 65, 59.5, -Math.PI / 2, Object.assign({ big: 2.4, col: C.red }, o));
    else if (b.key === 'hotdog') TOYS.addPerm('hotdog', 58, 51.5, -1.53, o);
    else if (b.key === 'igloo') { TOYS.addPerm('igloo', IGLOO[0], IGLOO[1], IGLOO_YAW, o); G.doors = null; }
    else if (b.key === 'rink') TOYS.addPerm('rink', POND[0], POND[1], 0, o);
    else if (b.key === 'park') {
      const P = G.paths.find((q) => q.name === 'Sunny Side');
      const a0 = pathAt(P, 0.12 * P.len);
      TOYS.addPerm('arch', a0.p[0], a0.p[1], Math.atan2(a0.d[0], a0.d[1]), Object.assign({ w: P.w * 2 + 1.5 }, o));
      [0.3, 0.55, 0.8].forEach((f, i) => { const a = pathAt(P, f * P.len), lat = (i - 1) * P.w * 0.3, n = [-a.d[1], a.d[0]]; TOYS.addPerm('ramp', a.p[0] + n[0] * lat, a.p[1] + n[1] * lat, Math.atan2(a.d[0], a.d[1]), Object.assign({ age: age + i * 0.25 * (fresh ? -1 : 0) }, o)); });
    }
    placed |= 1 << b.id;
    if (fresh) {
      const s = spotOf(b), p = [s[0], hAt(s[0], s[1]), s[1]];
      TOYS.puff(add(p, [0, 0.5, 0]), 30, 3, 3.5);
      emit('place', p);
      setTimeout(() => { TOYS.show(add(p, [0, 0, 0]), 6); emit('yay', null); }, 700);
      toast(`🎉 ${tr('New: {what}!', { what: tr(b.name) })}`);
    }
  }
  function unplace(b) { TOYS.removeBuilt(b.id); placed &= ~(1 << b.id); if (b.key === 'igloo') G.doors = null; }

  // what is built: the server's when playing together, else this device's
  function apply(m, fresh) {
    for (const b of LIST) {
      const want = !!(m & (1 << b.id)), is = !!(placed & (1 << b.id));
      if (want && !is) place(b, fresh); else if (!want && is) unplace(b);
    }
    mask = m;
    if (!$('shop').hidden) list();
  }
  function init() { apply(mine, false); showStars(); }
  // a snapshot (net.js): new builds pop up (not the ones already there when this device joined)
  function sync(m) { if (m === mask && synced) return; apply(m, synced); synced = true; }

  // ---------- the shop ----------
  function showStars() { if (HOOKS.showStars) HOOKS.showStars(); const el = $('shopStars'); if (el) el.textContent = `⭐ ${wallet()}`; }
  function buy(b) {
    if (mask & (1 << b.id)) return;
    if (wallet() < b.price) { toast(tr('⭐ {n} more stars to build that!', { n: b.price - wallet() })); return; }
    spent += b.price;
    try { localStorage.setItem(SPENT_KEY, String(spent)); } catch { /* no storage */ }
    showStars();
    open(false);
    const s = spotOf(b);
    flyTo([s[0], hAt(s[0], s[1]), s[1]], b.key === 'park' ? 16 : 10, () => {
      if (NET.build && NET.build(b.id)) return;   // (together: the server builds it, and the next snapshot brings it)
      mine |= 1 << b.id;
      try { localStorage.setItem(MINE_KEY, String(mine)); } catch { /* no storage */ }
      apply(mine, true);
    });
  }
  function list() {
    const el = $('shopList');
    el.innerHTML = '';
    for (const b of LIST) {
      const built = !!(mask & (1 << b.id)), can = wallet() >= b.price;
      const c = document.createElement('button');
      c.className = 'sc' + (built ? ' built' : can ? '' : ' dear');
      c.innerHTML = `<span class="si"></span><span class="sn"></span><span class="sp"></span>`;
      c.querySelector('.si').textContent = b.icon;
      c.querySelector('.sn').textContent = tr(b.name);
      c.querySelector('.sp').textContent = built ? tr('✅ Built') : `⭐ ${b.price}`;
      c.setAttribute('aria-label', `${tr(b.name)}, ${built ? tr('✅ Built') : `${b.price} ⭐`}`);
      c.onclick = () => {
        if (built) { const s = spotOf(b); open(false); flyTo([s[0], hAt(s[0], s[1]), s[1]], 10); return; }
        buy(b);
      };
      el.appendChild(c);
    }
    showStars();
  }
  function open(on) {
    $('shop').hidden = !on; $('buildBtn').setAttribute('aria-pressed', String(on));
    if (on) { if (TOYS.tool) TOYS.setTool(TOYS.tool); list(); emit('place', null); }
  }

  // ---------- for the rest of the game ----------
  // the igloo's door, with the lodge's and the huts' (cold guests go in to warm up)
  function doors() { if (!has('igloo')) return []; const x = IGLOO[0] + Math.sin(IGLOO_YAW) * 3.4, z = IGLOO[1] + Math.cos(IGLOO_YAW) * 3.4; return [[x, hAt(x, z), z]]; }
  // the pond's ice: slippery on foot (whether the rink is built or not)
  const onIce = (x, z) => x >= 23 && x < 29 && z >= 57 && z < 62;

  function wire() {
    $('buildBtn').onclick = () => open($('shop').hidden);
    $('shopX').onclick = () => open(false);
    addEventListener('langchange', () => { if (!$('shop').hidden) list(); });
  }
  return { init, wire, sync, open, doors, onIce, has, get spent() { return spent; }, get wallet() { return wallet(); }, LIST, refresh: showStars };
})();
