// Brickslope families and friends: guests who came to the resort together and stay together.
//   who        a family is one or two grown-ups and one to three children (small skiers, on the easy runs), all in
//              the same jacket; friends are two to four, in the same helmet and a white stripe. About half the
//              guests are in one. Tap a guest: the card says who they're with.
//   together   a group joins the lift queue together (so they share a chair, or the next one), waits at the top for
//              whoever is on the chairs behind, then skis the same run in a line, the children in the middle, all
//              at the speed of the slowest. At the bottom they wait in a circle by the next lift until everyone
//              is down, and then decide together: in for lunch, to bed, or up again.
//   lost       now and then a child takes the wrong run and ends up alone at the bottom of it, crying. The family
//              waits by their lift, worried. Ride someone to the child and press 🧒: the child follows you, and the
//              way to the family is shown. Stars when they're together again. (Left alone, the child finds the way
//              back in the end.)
//   you        ride someone who came with family or friends and the others come along: behind you down the runs,
//              into the lift queue after you, off at the top after you.
// Each device has its own groups, like its own guests: the same ones, made from the guests' ids.
// Classic script, loaded after liftfix.js: it uses the game's globals (G, hAt, joinQueue, startSki, pickPath, ...).
// game.js calls GROUPS.init(), .update(dt), .hud(), .nearby(g), .afterRun(g), .hold(g, dt), .path(g, li), .top(g),
// .out(g, door), .why(g) and .card(g).
'use strict';
const GROUPS = (() => {
  const KID = 0.68;                         // a child's size
  const WAIT = 60, WAIT_LOST = 240;         // how long a group waits at the bottom for the rest (for a lost child)
  const HOLD = 45;                          // and at the top for the next chairs
  const groups = [];
  let nextLost = 0;
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const away = (m) => m.ctrl || m.remote || m.hiding || m.id >= G.crowd;   // not the AI's to move
  const names = (l) => l.map((m) => m.name).join(', ');

  // ---------- making the groups (and putting each together, wherever setup left its first member) ----------
  function init() {
    const r = mulberry32(5150), gs = G.guests, pk = (a) => a[Math.floor(r() * a.length)];
    for (let i = 0; i < gs.length;) {
      const x = r(), fam = x < 0.12, friends = !fam && x < 0.24;
      if (!fam && !friends) { i++; continue; }
      const adults = fam ? (r() < 0.75 ? 2 : 1) : 2 + Math.floor(r() * 3), kids = fam ? 1 + Math.floor(r() * 3) : 0, n = adults + kids;
      if (i + n > gs.length) break;
      // in the line down a run: a grown-up first, the children, the other grown-up last
      const m = gs.slice(i, i + n), grp = { fam, m, meet: null, path: null, pathLi: -1, pathT: -1e9, held: null, you: null };
      const jacket = pk(JACK), helmet = pk(HELM);
      m.forEach((g, k) => {
        g.grp = grp; g.rank = k; g.phase = m[0].phase; g.freq = m[0].freq;
        if (fam) {
          g.app.jacket = jacket;
          if (k >= 1 && k <= kids) {
            g.kid = true; g.skill = 0.05 + r() * 0.3; g.board = false;
            Object.assign(g.app, { scale: KID, board: null, backpack: null, helmet: pk(HELM), stripe: null });
          }
        } else Object.assign(g.app, { helmet, stripe: C.white });
      });
      groups.push(grp);
      i += n;
    }
    for (const grp of groups) together(grp);
  }
  function detach(g) {
    unqueue(g);
    if (g.chair) { const c = g.chair, j = c.riders.indexOf(g); if (j >= 0) c.riders.splice(j, 1); g.chair = null; }
  }
  function together(grp) {
    const [lead, ...rest] = grp.m, ok = (g) => !['toTrain', 'platform', 'boarding', 'train'].includes(g.state);
    if (!ok(lead)) return;
    if (lead.state === 'ski') {
      let v = lead.v;
      for (const g of rest) { if (!ok(g)) continue; detach(g); startSki(g, lead.path, 0); v = Math.min(v, g.v); }
      grp.m.forEach((g, k) => { if (g.state !== 'ski' || g.path !== lead.path) return; g.v = v; g.d = Math.max(0, lead.d - k * 2.2); });
    } else if (lead.state === 'queue') {
      const lf = G.lifts[lead.lift];
      for (const g of rest) { if (!ok(g)) continue; detach(g); joinQueue(g, lead.lift); g.pos = slotPos(lf, lf.queue.length - 1); }
    } else if (lead.state === 'inside') {
      for (const g of rest) { if (!ok(g)) continue; detach(g); g.state = 'inside'; g.timer = lead.timer; g.pos = [...G.door]; g.door = lead.door; }
    } else if (lead.state === 'lift') {
      const lf = G.lifts[lead.lift], c = lead.chair;
      for (const g of rest) {
        if (!ok(g)) continue; detach(g);
        if (c.riders.length < lf.T.seats) { c.riders.push(g); g.state = 'lift'; g.chair = c; g.lift = lead.lift; }
        else { joinQueue(g, lead.lift); g.pos = slotPos(lf, lf.queue.length - 1); }
      }
    }
  }

  // ---------- the bottom: a meeting place by the next lift, a circle of skiers, and a decision ----------
  // beside the queue, on open snow: no hut, tree or lift line in the circle, fairly flat, and not on another group's
  // place (the first such of a list of spots, started at a different one for each group)
  const SPOTS = [];
  for (const back of [-1.5, -3.5, 0.5, -5.5, 2.5]) for (const side of [4, -4, 5.5, -5.5, 7, -7]) SPOTS.push([side, back]);
  function clear(p, li) {
    const h = hAt(p[0], p[2]);
    for (let i = 0; i <= 8; i++) {
      const a = i / 8 * Math.PI * 2, r = i < 8 ? 1.7 : 0, x = p[0] + Math.sin(a) * r, z = p[2] + Math.cos(a) * r;
      if (treeHit(x, z) || inHouse(x, z) || houseHit(x, z, 0.6) || stationAt(x, z, 1.5) >= 0 || onRails(x, z, 3) || Math.abs(hAt(x, z) - h) > 0.9 || liftDist(x, z) < 1.8) return false;
    }
    for (const q of groups) if (q.meet && q.meet.li === li && flat(q.meet.p, p) < 3.6) return false;
    return true;
  }
  function meetAt(grp, li) {
    const lf = G.lifts[li], k0 = groups.indexOf(grp) % SPOTS.length;
    let p = null;
    for (let k = 0; k < SPOTS.length && !p; k++) {
      const [side, back] = SPOTS[(k0 + k) % SPOTS.length], q = add(lf.qb, add(scl(lf.L.perp, side), scl(lf.L.dir, back)));
      if (clear(q, li)) p = q;
    }
    p = p || add(lf.qb, scl(lf.L.perp, 4));
    p[1] = hAt(p[0], p[2]);
    return { li, p, t: G.t };
  }
  // where each stands: round the meeting place, facing in (a chat while they wait)
  function spot(grp, g) {
    const n = grp.m.length, a = g.rank / n * Math.PI * 2, r = n > 2 ? 0.95 : 0.6, c = grp.meet.p;
    const x = c[0] + Math.sin(a) * r, z = c[2] + Math.cos(a) * r;
    return [x, hAt(x, z), z];
  }
  // game.js's afterRun asks first: a grouped guest at the bottom of a run waits for the others (or skis with you)
  function afterRun(g) {
    const grp = g.grp;
    if (!grp || g.ctrl) return false;
    if (grp.you && flat(g.pos, grp.you.pos) < 120) { tagOn(g, grp.you); return true; }
    if (g.lostNext) {
      g.lostNext = false;
      const fp = grp.path != null ? G.paths[grp.path] : null, end = fp && fp.s[fp.s.length - 1];
      if (end && Math.hypot(end[0] - g.pos[0], end[1] - g.pos[2]) > 25) { lose(g, fp); return true; }
    }
    if (!grp.meet || G.t - grp.meet.t > 300) grp.meet = meetAt(grp, nextLift(g.pos));
    g.state = 'regroup'; g.at = false;
    return true;
  }
  // everyone who'll be at the meeting place soon (and so worth waiting for)
  function coming(grp) {
    return grp.m.filter((m) => !away(m) && (['ski', 'toPiste', 'fallen', 'lift', 'carried', 'buried', 'lost', 'toy'].includes(m.state) ||
      (m.state === 'regroup' && !m.at) || (m.state === 'tag' && m.help)));
  }
  function decide(grp) {
    const here = grp.m.filter((m) => m.state === 'regroup' && !away(m)), li = grp.meet.li;
    grp.meet = null;
    if (!here.length) return;
    const lead = here.find((m) => !m.kid) || here[0];
    let need = null, v = 0;
    for (const m of here) { const t = topNeed(m); if (t.v > v) { v = t.v; need = t.k; } }
    const bed = G.night && !lead.owl;
    if ((bed || v > 0.7 || grng() < 0.05) && goInside(lead, bed ? 'bed' : v > 0.7 ? need : null, 80)) {
      for (const m of here) if (m !== lead) { unqueue(m); m.door = lead.door; m.goal = lead.goal; m.state = 'toLodge'; }
    } else for (const m of here) joinQueue(m, li);   // (in their order: one chair, or the next ones)
    for (const m of here) m.at = false;
    feel(lead, grp.fam ? '👍' : '🙌');
  }
  // out of the lodge together: when one comes out, so do the others inside behind the same door
  function out(g, door) {
    const grp = g.grp;
    if (!grp) return;
    for (const m of grp.m) {
      if (m === g || m.state !== 'inside' || away(m) || (m.door || null) !== (door || null)) continue;
      const d = door || G.door;
      m.pos = [d[0] + 0.6 + m.rank * 0.3, hAt(d[0] + 0.6, d[2]), d[2] + 0.4]; m.door = null; m.goal = null;
      if (g.state === 'toTrain' && roomAt(g.st)) { goTrain(m, g.st); m.dest = g.dest; } else joinQueue(m, g.lift || 0);
    }
  }

  // ---------- the top: one run for the whole group, chosen for the weakest skier; wait, then off in a line ----------
  function path(g, li) {
    const grp = g.grp;
    if (!grp) return null;
    if (grp.path == null || grp.pathLi !== li || G.t - grp.pathT > 90) {
      const low = grp.m.reduce((a, m) => (m.skill < a.skill ? m : a), grp.m[0]);
      grp.path = pickPath(low, li); grp.pathLi = li; grp.pathT = G.t;
    }
    if (g.lostNext) {
      // the wrong run: one from the same lift that ends somewhere else
      const end = (P) => P.s[P.s.length - 1], fe = end(G.paths[grp.path]);
      const far = [];
      G.paths.forEach((P, i) => { if (P.lifts.includes(li) && !P.off && P.diff <= 2 && Math.hypot(end(P)[0] - fe[0], end(P)[1] - fe[1]) > 25) far.push(i); });
      if (far.length) return far[Math.floor(grng() * far.length)];
      g.lostNext = false;
    }
    return grp.path;
  }
  // game.js's toPiste, at the top of the run: true while this one waits for the others
  function hold(g, dt) {
    const grp = g.grp;
    if (!grp || g.ctrl || g.lostNext) return false;
    const still = grp.m.filter((m) => m !== g && !away(m) && !m.lostNext && (
      (m.state === 'lift' && m.lift === g.lift && m.chair && m.chair.s < G.lifts[m.lift].up.len) ||
      ((m.state === 'queue' || m.state === 'toQueue') && m.lift === g.lift) ||
      (m.state === 'toPiste' && m.path === g.path && !m.holding)));
    if (!grp.held || G.t - grp.held > HOLD + 30) grp.held = G.t;
    if (still.length && G.t - grp.held < HOLD) {
      // side by side across the top of the run, facing down it
      const P = G.paths[g.path], a = P.s[0], b = P.s[1], d = norm([b[0] - a[0], 0, b[1] - a[1]]), n = grp.m.length;
      const o = (g.rank - (n - 1) / 2) * 1.0, x = a[0] - d[2] * o, z = a[1] + d[0] * o;
      g.holding = true;
      if (stepTo(g, [x, 0, z], 1.6, dt)) g.yaw = angLerp(g.yaw, Math.atan2(d[0], d[2]), Math.min(1, dt * 5));
      return true;
    }
    // all here (or waited long enough): off together, in their order, at the slowest one's speed
    const go = grp.m.filter((m) => m === g || (m.state === 'toPiste' && m.holding && m.path === g.path));
    let v = 1e9;
    for (const m of go) { m.holding = false; startSki(m, g.path, 0); v = Math.min(v, m.v); }
    go.forEach((m, k) => { m.v = v; m.d = -k * 2.2; });
    grp.held = null;
    return true;
  }
  // off the chair at the top: one who was following you follows you again
  function top(g) {
    if (!g.tagLift) return false;
    g.tagLift = false;
    const L = g.lead;
    if (L && L === G.sel && L.ctrl && G.mode === 'fps') { tagOn(g, L); return true; }
    g.lead = null;
    if (g.help) { g.help = false; g.state = 'lost'; }
    return false;
  }

  // ---------- following you ----------
  function tagOn(g, L) {
    detach(g);
    g.state = 'tag'; g.lead = L; g.tagV = 0; g.holding = false; g.at = false; g.tagLift = false;
  }
  function untag(g) {
    g.walking = false; g.lead = null; g.tagLift = false; g.tagV = 0;
    if (g.help) { g.help = false; g.state = 'lost'; return; }
    joinQueue(g, nextLift(g.pos));
  }
  // into the queue behind you (and behind any of yours already in it): your chair if there's room, else the next
  const afterYou = (q, L) => { let at = 0; q.forEach((m, j) => { if (m === L || (m.tagLift && m.lead === L)) at = j + 1; }); return at; };
  function queueAfter(g, L) {
    const lf = G.lifts[L.lift], q = lf.queue;
    unqueue(g); g.lift = L.lift; g.state = 'queue'; g.ready = false; g.walking = false; g.tagLift = true;
    q.splice(afterYou(q, L), 0, g);
  }
  function follow(g, k, dt) {
    const L = g.lead;
    if (!L || L !== G.sel || !L.ctrl || G.mode !== 'fps') { untag(g); return; }
    if (flat(g.pos, L.pos) > 90) { untag(g); return; }
    // you're queueing (or already riding): skate straight to the place behind you, then join the queue there
    if (L.state === 'queue' || L.state === 'lift') {
      const lf = G.lifts[L.lift], t = slotPos(lf, afterYou(lf.queue, L)), d = flat(g.pos, t);
      if (d < 0.4) { queueAfter(g, L); return; }
      const s = Math.min(d, clamp(1.5 + d * 1.4, 0, 8) * dt), dx = t[0] - g.pos[0], dz = t[2] - g.pos[2];
      g.pos = [g.pos[0] + dx / d * s, 0, g.pos[2] + dz / d * s]; g.pos[1] = hAt(g.pos[0], g.pos[2]);
      g.yaw = angLerp(g.yaw, Math.atan2(dx, dz), Math.min(1, dt * 8)); g.tagV = s / Math.max(dt, 1e-3); g.walking = false;
      return;
    }
    const P = G.pl, f = playerFwd(L), moving = L.state === 'player';
    const back = 2.6 + k * 1.9, side = (k % 2 ? 1 : -1) * 1.1;
    const tx = L.pos[0] - f[0] * back + f[2] * side, tz = L.pos[2] - f[2] * back - f[0] * side;
    const dx = tx - g.pos[0], dz = tz - g.pos[2], dist = Math.hypot(dx, dz);
    g.walking = !!(L.walking || L.sled);
    const lv = moving ? (g.walking ? Math.min(P.v, 4) : P.v) : 0;
    let v = dist < 0.25 && lv < 0.3 ? 0 : clamp(lv + (dist - 0.2) * 1.4, 0, g.walking ? 6 : 22);
    const s = Math.min(dist, v * dt);
    if (s > 1e-4) {
      g.pos = [g.pos[0] + dx / dist * s, 0, g.pos[2] + dz / dist * s];
      g.yaw = angLerp(g.yaw, Math.atan2(dx, dz), Math.min(1, dt * 8));
    } else g.yaw = angLerp(g.yaw, L.yaw, Math.min(1, dt * 3));
    g.pos[1] = hAt(g.pos[0], g.pos[2]);
    g.tagV = mix(g.tagV || 0, s / Math.max(dt, 1e-3), Math.min(1, dt * 6));
  }
  // you ride one of a group: the others nearby come along (and leave you when you stop)
  function withYou(grp, me) {
    grp.you = me;
    let n = 0;
    for (const m of grp.m) {
      if (m === me || away(m) || !['ski', 'toPiste', 'regroup', 'queue', 'toQueue', 'idle'].includes(m.state) || flat(m.pos, me.pos) > 80) continue;
      tagOn(m, me); n++;
    }
    if (n) toast(tr(grp.fam ? '👨‍👩‍👧 Your family skis with you!' : '👫 Your friends ski with you!'));
  }

  // ---------- a lost child ----------
  function lose(g, famP) {
    const grp = g.grp;
    g.state = 'lost'; g.lostT = 0; g.at = false; feel(g, '😢');
    if (!grp.meet || G.t - grp.meet.t > 300) grp.meet = meetAt(grp, famP.toLift);
    grp.meet.t = G.t;
    if (G.mode === 'fps' || G.mode === 'iso') toast(tr('😢 {name} has lost their family! Can you help?', { name: g.name }));
  }
  function help(kid, me) {
    kid.help = true; tagOn(kid, me);
    const grp = kid.grp;
    toast(grp.meet ? tr("👨‍👩‍👧 {name}'s family is waiting by the {lift}.", { name: kid.name, lift: tr(G.lifts[grp.meet.li].name) })
      : tr("👨‍👩‍👧 Find {name}'s family: {names}", { name: kid.name, names: names(grp.m.filter((m) => m !== kid)) }));
  }
  function reunite(kid, found) {
    const grp = kid.grp;
    kid.help = false; kid.lead = null; kid.walking = false; kid.tagV = 0;
    if (grp.meet) { kid.state = 'regroup'; kid.at = false; }
    else if (found.state === 'queue') joinQueue(kid, found.lift);
    else joinQueue(kid, nextLift(kid.pos));
    feel(kid, '❤️');
    for (const m of grp.m) if (m !== kid && flat(m.pos, kid.pos) < 30) feel(m, '❤️');
    WISHES.note('lost'); TOYS.give(3, tr('👨‍👩‍👧 {name} is back with the family!', { name: kid.name }), kid.pos);
  }
  // a lift with easy runs that end far apart (somewhere to take the wrong one)
  const ASTRAY = new Map();
  function astray(li) {
    if (!ASTRAY.has(li)) {
      const e = G.paths.filter((P) => P.lifts.includes(li) && !P.off && P.diff <= 2).map((P) => P.s[P.s.length - 1]);
      ASTRAY.set(li, e.some((a) => e.some((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) > 25)));
    }
    return ASTRAY.get(li);
  }
  function lostTick() {
    if (!nextLost) nextLost = G.t + 120 + grng() * 120;
    if (G.t < nextLost) return;
    if (G.night || G.guests.some((g) => g.state === 'lost' || g.lostNext || g.help)) { nextLost = G.t + 30; return; }
    // a child on the way up (still low on the lift), whose family isn't with you
    const kids = G.guests.filter((g) => g.kid && !away(g) && !g.grp.you && g.state === 'lift' && g.chair && g.chair.s < G.lifts[g.lift].up.len * 0.6 && astray(g.lift));
    if (!kids.length) { nextLost = G.t + 15; return; }
    kids[Math.floor(grng() * kids.length)].lostNext = true;
    nextLost = G.t + 200 + grng() * 160;
  }

  // ---------- every frame ----------
  function update(dt) {
    if (!G) return;
    const me = G.sel && G.sel.ctrl && G.mode === 'fps' && G.sel.state !== 'lost' ? G.sel : null;
    for (const grp of groups) {
      if (grp.you && grp.you !== me) grp.you = null;   // (followers find out for themselves, below)
      if (me && me.grp === grp && !grp.you) withYou(grp, me);
      // everyone at the meeting place, or long enough: decide
      if (grp.meet) {
        const at = grp.m.some((m) => m.state === 'regroup' && m.at && !away(m));
        const lost = grp.m.some((m) => (m.state === 'lost' || m.help) && !away(m));
        if (at && (!coming(grp).length || G.t - grp.meet.t > (lost ? WAIT_LOST : WAIT))) decide(grp);
        else if (!grp.m.some((m) => (m.state === 'regroup' || m.state === 'lost' || m.help) && !away(m)) && G.t - grp.meet.t > WAIT_LOST) grp.meet = null;
      }
    }
    lostTick();
    const ks = new Map();
    for (const g of G.guests) {
      if (g.ctrl || g.remote) continue;
      if (g.state === 'regroup') {
        const grp = g.grp;
        if (!grp || !grp.meet) { g.at = false; joinQueue(g, nextLift(g.pos)); continue; }
        if (!g.at) g.at = stepTo(g, spot(grp, g), 2.2, dt);
        else {
          const c = grp.meet.p; g.yaw = angLerp(g.yaw, Math.atan2(c[0] - g.pos[0], c[2] - g.pos[2]), Math.min(1, dt * 4));
          if (g.wasLost) { g.wasLost = false; feel(g, '❤️'); for (const m of grp.m) if (m !== g && m.state === 'regroup') feel(m, '❤️'); }
          // a chat while they wait (and a worried look while a child is lost)
          else if (!g.mood && grng() < dt * 0.06) feel(g, !g.kid && grp.m.some((m) => m.state === 'lost' || m.help) ? '😟' : grng() < 0.5 ? '😄' : '💬');
        }
      } else if (g.state === 'lost') {
        g.lostT += dt;
        if (!g.mood && grng() < dt * 0.4) feel(g, '😢');
        g.yaw += Math.sin(G.t * 0.7 + g.id) * dt * 0.8;                       // looking about
        if (g.lostT > 150) { g.wasLost = true; if (g.grp.meet) { g.state = 'regroup'; g.at = false; } else joinQueue(g, nextLift(g.pos)); }
      } else if (g.state === 'tag') {
        const k = ks.get(g.lead) || 0; ks.set(g.lead, k + 1);
        follow(g, k, dt);
        // a lost child you lead, near anyone of the family: home
        if (g.state === 'tag' && g.help) { const f = g.grp.m.find((m) => m !== g && m.state !== 'lost' && !m.help && flat(m.pos, g.pos) < 5); if (f) reunite(g, f); }
      }
    }
  }

  // ---------- the player ----------
  function nearby(g) {
    if (!g) return null;
    let best = null, bd = 3;
    for (const o of G.guests) {
      if (o.state !== 'lost' || o === g) continue;
      const d = flat(o.pos, g.pos);
      if (d < bd) { bd = d; best = o; }
    }
    if (!best) return null;
    const kid = best;
    return { type: 'lost', label: tr('🧒 Help {name} find the family', { name: kid.name }), run() { help(kid, g); } };
  }
  // over lost children: who they are; while you lead one, the way to the family (an arrow at the edge if off screen)
  const ARR = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
  function hud() {
    if (G.mode === 'enter') return;
    const W = innerWidth, H = innerHeight, on = (s) => s[2] < 1 && s[0] >= 0 && s[1] >= 0 && s[0] <= W && s[1] <= H;
    for (const g of G.guests) {
      if (g.state === 'lost') { const s = project(add(g.pos, [0, 2.2, 0])); if (on(s)) lab('lab', `🧒 ${g.name}`, s); continue; }
      if (g.state !== 'tag' || !g.help || g.lead !== G.sel) continue;
      // the nearest of the family
      let f = null, fd = 1e9;
      for (const m of g.grp.m) { if (m === g || m.state === 'inside') continue; const d = flat(m.pos, g.pos); if (d < fd) { fd = d; f = m; } }
      if (!f) continue;
      const s = project(add(f.pos, [0, 2.6, 0])), txt = `👨‍👩‍👧 ${Math.round(fd)} m`;
      if (on(s)) { lab('lab friend', txt, s, '#F59E0B'); continue; }
      let dx = s[0] - W / 2, dy = s[1] - H / 2;
      if (s[2] > 1) { dx = -dx; dy = -dy; }
      if (!dx && !dy) dy = 1;
      const top = 74, bot = H - 150, cy = (top + bot) / 2, k = Math.min((W / 2 - 34) / Math.abs(dx || 1e-6), (cy - top) / Math.abs(dy || 1e-6));
      const ar = ARR[((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8];
      lab('lab friend edge', `${ar} ${txt}`, [W / 2 + dx * k, cy + dy * k + 12], '#F59E0B');
    }
  }
  // the guest card: what they're doing, and who with
  function why(g) {
    const grp = g.grp;
    if (!grp) return null;
    if (g.state === 'regroup') {
      const lost = grp.m.find((m) => m.state === 'lost' || m.help);
      if (lost && !g.kid) return tr('😟 Waiting for {name}', { name: lost.name });
      return tr(grp.fam ? '👨‍👩‍👧 Waiting for the family' : '👫 Waiting for friends');
    }
    if (g.state === 'lost') return tr('😢 Lost! Looking for the family');
    if (g.state === 'tag') return g.help ? tr('🧒 Following you to the family') : tr(grp.fam ? '👨‍👩‍👧 Skiing with you' : '👫 Skiing with you');
    if (g.state === 'toPiste' && g.holding) return tr('⏳ Waiting for the others');
    return null;
  }
  function card(g) {
    const grp = g.grp;
    if (!grp) return '';
    return tr(grp.fam ? '👨‍👩‍👧 With {names}' : '👫 With {names}', { names: names(grp.m.filter((m) => m !== g)) });
  }

  return { init, update, hud, nearby, afterRun, hold, path, top, out, why, card, get list() { return groups; } };
})();
