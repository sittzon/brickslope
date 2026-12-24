// Brickslope daily wishes: three small things to do each day at the resort, new every morning.
//   the wishes   each in-game morning (and the first time you play) three are picked: an easy one (wave to guests,
//                put hats on them, take the train, ride a given lift, find an animal), a bigger one (snowball hits,
//                jumps, sledding, litter, helping the fallen, three different lifts) and a special one (bring a
//                lost child home, ride a lift with your family or friends, a ski school diploma, a mission).
//   the panel    ✨ 1/3 in the top row: tap it for the list and how far along each is.
//   stars        2 for each wish, and 5 more for all three. Unfinished wishes go at the next morning.
// Each device has its own wishes, kept across reloads (localStorage), like its own stars.
// Classic script, loaded after groups.js. game.js calls WISHES.init() and WISHES.update(dt); the rest of the game
// calls WISHES.note(kind, n, key) when the player does something a wish might count.
'use strict';
const WISHES = (() => {
  const KEY = 'brickslope.wishes';
  const EACH = 2, ALL = 5;
  // kind: what note() reports; n: how many; key: count different ones only (lifts, guests); tier: easy, big, special
  const POOL = [
    { id: 'wave', tier: 0, kind: 'wave', n: 3, key: true, text: '👋 Wave to {n} guests' },
    { id: 'hat', tier: 0, kind: 'hat', n: 3, key: true, text: '🎩 Put silly hats on {n} guests' },
    { id: 'train', tier: 0, kind: 'train', n: 1, text: '🚂 Take the train' },
    { id: 'lift1', tier: 0, kind: 'lift', n: 1, one: true, text: '🚡 Ride the {lift}' },
    { id: 'animal', tier: 0, kind: 'animal', n: 1, text: '🦌 Find an animal' },
    { id: 'troll', tier: 0, kind: 'troll', n: 1, text: '🧌 Visit the troll in the Troll Forest' },
    { id: 'lifts', tier: 1, kind: 'lift', n: 3, key: true, text: '🚡 Ride {n} different lifts' },
    { id: 'snowball', tier: 1, kind: 'snowball', n: 5, text: '❄️ Hit {n} guests with snowballs' },
    { id: 'jump', tier: 1, kind: 'jump', n: 3, text: '🚀 Do {n} jumps' },
    { id: 'sled', tier: 1, kind: 'sled', n: 2, text: '🛷 Slide down the sledding hill {n} times' },
    { id: 'trash', tier: 1, kind: 'trash', n: 3, text: '🗑️ Put {n} pieces of litter in a bin' },
    { id: 'help', tier: 1, kind: 'help', n: 2, text: '🤝 Help {n} skiers who fell' },
    { id: 'gnome', tier: 1, kind: 'gnome', n: 3, text: '🧙 Find {n} gnomes by the Troll Trail' },
    { id: 'cave', tier: 1, kind: 'cave', n: 1, text: '💎 Take the train through the crystal cave' },
    { id: 'sky', tier: 1, kind: 'sky', n: 1, text: '🎈 Fly the balloon to Penguin Island' },
    // (only in that season, and then the first of its tier to be picked)
    { id: 'gifts', tier: 1, kind: 'season', season: 'xmas', n: 3, text: '🎁 Find {n} presents by the green runs' },
    { id: 'buns', tier: 1, kind: 'season', season: 'lucia', n: 3, text: '🥐 Find {n} saffron buns by the green runs' },
    { id: 'medals', tier: 1, kind: 'season', season: 'sport', n: 3, text: '🏅 Find {n} medals by the green runs' },
    { id: 'eggs', tier: 1, kind: 'season', season: 'easter', n: 3, text: '🥚 Find {n} Easter eggs by the green runs' },
    { id: 'lost', tier: 2, kind: 'lost', n: 1, text: '🧒 Bring a lost child back to their family' },
    { id: 'crew', tier: 2, kind: 'crew', n: 1, text: '👫 Ride a lift with your family or friends' },
    { id: 'school', tier: 2, kind: 'school', n: 1, text: '🎓 Get a ski school diploma' },
    { id: 'mission', tier: 2, kind: 'mission', n: 1, text: '👑 Help out with a mission' },
    { id: 'parade', tier: 2, kind: 'parade', n: 1, text: '🐧 Lead a parade of five penguins' },
    { id: 'race', tier: 2, kind: 'race', n: 1, text: '🏁 Race in the slalom' },
    { id: 'torch', tier: 2, kind: 'torch', n: 1, text: '🔥 Join the torchlight descent' },
  ];
  const byId = new Map(POOL.map((w) => [w.id, w]));
  // today: { day, list: [{ id, have, keys: [], lift? , done }], bonus }
  let S = null, lastS = null, open = false, freeAt = 0;
  // one reward toast after another (two wishes can come true at once), the first after the deed's own star
  const later = (f) => { const now = performance.now(), at = Math.max(now + 1400, freeAt); freeAt = at + 2200; setTimeout(f, at - now); };

  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* no storage */ } }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && Array.isArray(s.list) && s.list.length === 3 && s.list.every((w) => byId.has(w.id))) return s;
    } catch { /* none, or not ours */ }
    return null;
  }
  // a new day's three: one of each tier, never yesterday's
  function roll(day) {
    const r = mulberry32(day * 2654435761 + 77), was = new Set(S ? S.list.map((w) => w.id) : []);
    const list = [0, 1, 2].map((tier) => {
      const all = POOL.filter((w) => w.tier === tier && (!w.season || w.season === SEASONS.id));
      let c = all.filter((w) => !was.has(w.id));
      if (c.some((w) => w.season)) c = c.filter((w) => w.season);
      if (!c.length) c = all;
      const w = c[Math.floor(r() * c.length)], o = { id: w.id, have: 0, keys: [], done: false };
      if (w.one) o.lift = Math.floor(r() * G.lifts.length);
      return o;
    });
    S = { day, list, bonus: false };
    save(); show();
  }
  function textOf(o) {
    const w = byId.get(o.id);
    return tr(w.text, { n: w.n, lift: o.lift != null ? tr(G.lifts[o.lift].name) : '' });
  }

  // something happened that a wish may count
  function note(kind, n = 1, key = null) {
    if (!S || !G) return;
    let changed = false;
    for (const o of S.list) {
      const w = byId.get(o.id);
      if (o.done || w.kind !== kind) continue;
      if (w.one && key !== o.lift) continue;
      if (w.key) { if (key == null || o.keys.includes(key)) continue; o.keys.push(key); o.have = o.keys.length; }
      else o.have = Math.min(w.n, o.have + n);
      changed = true;
      if (o.have >= w.n) {
        o.done = true;
        const at = G.sel && G.mode === 'fps' ? G.sel.pos : null;
        later(() => TOYS.give(EACH, tr('✨ Wish come true: {wish}', { wish: textOf(o) }), at));
        if (S.list.every((x) => x.done) && !S.bonus) {
          S.bonus = true;
          later(() => { TOYS.give(ALL, tr('✨ All three wishes today! Bonus stars!'), at); emit('yay', at); });
        }
      }
    }
    if (changed) { save(); show(true); }
  }

  // ---------- the button and the list ----------
  const $ = (id) => document.getElementById(id);
  function show(pop) {
    if (!S || !$('wishBtn')) return;
    const n = S.list.filter((o) => o.done).length;
    $('wishN').textContent = `${n}/3`;
    $('wishBtn').classList.toggle('all', n === 3);
    if (pop) { const b = $('wishBtn'); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    const L = $('wishList');
    L.textContent = '';
    for (const o of S.list) {
      const w = byId.get(o.id), li = document.createElement('li');
      li.className = o.done ? 'done' : '';
      const t = document.createElement('span'); t.textContent = (o.done ? '✅ ' : '') + textOf(o);
      const c = document.createElement('b'); c.textContent = o.done ? `+${EACH}⭐` : `${o.have}/${w.n}`;
      li.append(t, c); L.appendChild(li);
    }
    $('wishFoot').textContent = S.bonus ? tr('✨ All done today! New wishes in the morning.') : tr('All three: +{n} ⭐ more', { n: ALL });
  }
  function toggle(on = !open) {
    open = on;
    $('wishes').hidden = !on;
    $('wishBtn').setAttribute('aria-pressed', String(on));
    if (on) show();
  }

  function init() {
    S = load();
    $('wishBtn').onclick = (e) => { e.stopPropagation(); toggle(); };
    $('wishX').onclick = () => toggle(false);
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) toggle(false); });
    addEventListener('langchange', () => show());
    if (!S) roll(1 + Math.floor(Math.random() * 1e6)); else show();
  }
  // a new morning (the day's clock wrapping round, a time skip to the morning too): new wishes
  function update() {
    if (!S || G.dayS == null) return;
    if (lastS != null && G.dayS < lastS - CYC / 2) {
      roll(S.day + 1);
      toast(tr('✨ New wishes for today! Tap ✨ to see them.'));
      const b = $('wishBtn'); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    }
    lastS = G.dayS;
  }

  return { init, update, note, toggle, get today() { return S; } };
})();
