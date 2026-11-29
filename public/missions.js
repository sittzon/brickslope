// Brickslope missions: objectives the player completes by riding as a guest and pressing E (A on a pad) near the target.
//   snowmobile   a patrol snowmobile is stuck beside a run: dig it out
//   pickpocket   a thief works the queues: find the guest that matches the description and catch them
//   lostkid      a child is lost near a run: find them and send them to ski school
//   control      the avalanche risk is high: place charges at the marked spots to release the slope safely
//   avalanche    a slope has released: dig out the buried skiers before time runs out
// Classic script, loaded after game.js: it uses the game's globals (G, hAt, figure, toast, ...). game.js calls
// MISSIONS.update(dt), MISSIONS.draw(), MISSIONS.nearby(g) and MISSIONS.hud().
'use strict';
const MISSIONS = (() => {
  const JACK_NAMES = ['red', 'blue', 'yellow', 'green', 'orange', 'purple', 'pink', 'sky-blue', 'black', 'white', 'teal', 'lime', 'crimson'];
  const KIDS = ['Elsa', 'Tom', 'Liv', 'Max', 'Ebba', 'Noah', 'Alva', 'Leo'];
  const PATROL = [46.5, 2.4, 61.5];      // in front of the ski patrol hut
  const SCHOOL = [39.5, 0, 58];          // the magic carpet and cones
  const AVY_TIME = 240, DANGER = ['Low', 'Moderate', 'Considerable', 'High', 'Very high'];
  const DEBRIS = hex('#BCCCDD'), DEBRIS2 = hex('#A9BCD0');
  const DANGER_COL = ['#22C55E', '#FACC15', '#F97316', '#EF4444', '#111827'];

  const M = {
    list: [],          // active missions
    nextSide: 15,      // seconds until the next side mission
    risk: 0.18,        // avalanche risk 0..1 (shown as the 1-5 danger scale)
    debris: [],        // snow chunks left by avalanches: {p, s, t (seconds left)}
    slides: [],        // avalanches in motion
    tracked: null,     // the mission the compass points to
    completed: 0,
  };
  let uid = 1;

  // ---------- helpers ----------
  const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const P3 = (x, z) => [x, hAt(x, z), z];
  const rnd = Math.random;
  function award(points, msg) {
    G.score += points;
    toast(`${msg}  +${points}`);
    emit('score', null);
  }
  // a spot on open snow beside a run: piste index, how far along (0..1), which side
  function spotBeside(pi, t, side, extra = 2.5) {
    const P = PISTES[pi], k = Math.min(P.s.length - 2, Math.floor(t * (P.s.length - 1))), a = P.s[k], b = P.s[k + 1];
    const d = norm([b[0] - a[0], 0, b[1] - a[1]]), n = [d[2], 0, -d[0]];
    for (let e = extra; e < extra + 6; e += 0.5) {
      const x = a[0] + n[0] * side * (P.w + e), z = a[1] + n[2] * side * (P.w + e);
      const c = cellAt(Math.floor(x), Math.floor(z));
      if (c && !c.steep && c.t === 'snow' && !treeHit(x, z)) return { p: P3(x, z), yaw: Math.atan2(d[0], d[2]), run: P.label };
    }
    return null;
  }
  function randomSpot(extra) {
    for (let tries = 0; tries < 40; tries++) {
      const s = spotBeside(Math.floor(rnd() * PISTES.length), 0.15 + rnd() * 0.7, rnd() < 0.5 ? -1 : 1, extra);
      if (s) return s;
    }
    return { p: P3(40, 40), yaw: 0, run: 'the Blue run' };
  }
  // send a guest walking somewhere, then hand them back to the simulation
  function walkTo(g, to, then) { g.state = 'scripted'; g.script = { to, then }; }
  function offPath(oi) { return G.paths.find((P) => P.off && P.name === OFFPS[oi].label); }
  function pointOn(path, f, lat = 0) {
    const a = pathAt(path, f * path.len), n = [-a.d[1], a.d[0]];
    const x = a.p[0] + n[0] * lat, z = a.p[1] + n[1] * lat;
    return P3(x, z);
  }

  // ---------- mission kinds ----------
  function snowmobileMission() {
    const s = randomSpot(3);
    const m = {
      id: uid++, kind: 'snowmobile', title: 'Stuck snowmobile', target: s.p,
      text: `A patrol snowmobile is stuck in deep snow beside ${s.run}. Ride there and dig it out.`,
      yaw: s.yaw + 1.2, driving: 0, done: false,
      nearby(g) { return !this.done && dist2(g.pos, this.target) < 3.4 ? { label: 'Dig out the snowmobile', run: () => this.finish() } : null; },
      finish() { this.done = true; this.driving = 0.001; award(50, 'Snowmobile dug out — the patrol says thanks!'); emit('mission', this.target); },
      update(dt) {
        if (!this.driving) return true;
        this.driving += dt;
        const k = Math.min(1, this.driving / 9), p = [this.target[0] + (PATROL[0] - this.target[0]) * k, 0, this.target[2] + (PATROL[2] - this.target[2]) * k];
        this.pos = P3(p[0], p[2]); this.yaw = Math.atan2(PATROL[0] - this.target[0], PATROL[2] - this.target[2]);
        return this.driving < 9;
      },
      draw() {
        const p = this.pos || [this.target[0], this.target[1] - (this.done ? 0 : 0.28), this.target[2]];
        snowmobile(p, this.yaw);
        if (!this.done) {
          // the driver waves; snow piled round the skids
          const wave = Math.sin(G.t * 6) * 0.6;
          figure(add(this.target, [Math.cos(this.yaw) * 1.3, 0, -Math.sin(this.yaw) * 1.3]), this.yaw + 2.6, { jacket: C.red, cross: true, helmet: C.white, head: 'helmet', arms: [[-2.6 + wave, .3], [-.2, .2]] });
          const sr = mulberry32(this.id * 97);
          for (let i = 0; i < 14; i++) { const s = .25 + sr() * .3; W.sph(add(p, [(sr() - .5) * 2.2, .1, (sr() - .5) * 2.2]), [s, s * .6, s], C.white, MAT(.2), I3, false); }
          beacon(this.target, C.orange);
        } else figure(add(p, [0, .35, 0]), this.yaw, { pose: 'sit', jacket: C.red, cross: true, helmet: C.white, head: 'helmet' });
      },
    };
    return m;
  }

  function pickpocketMission() {
    const pool = G.guests.filter((g) => !g.ctrl && !g.thief && (g.state === 'ski' || g.state === 'queue' || g.state === 'lift'));
    if (pool.length < 2) return null;
    const thief = pool[Math.floor(rnd() * pool.length)], victim = pool.find((g) => g !== thief);
    const ji = Math.floor(rnd() * JACK.length);
    thief.saved = thief.app;
    thief.app = Object.assign({}, thief.app, { jacket: JACK[ji], helmet: HELM[1], stripe: hex('#FACC15'), backpack: null });
    thief.thief = true;
    const looks = `a ${JACK_NAMES[ji]} jacket with a yellow stripe and a black helmet, on ${thief.board ? 'a snowboard' : 'skis'}`;
    const m = {
      id: uid++, kind: 'pickpocket', title: 'Pickpocket', thief, target: null, done: false,
      text: `${victim.name}'s wallet was stolen in a lift queue. The thief wears ${looks}. Find them and catch them.`,
      hintT: 0, hint: '',
      nearby(g) {
        if (this.done || thief.state === 'inside' || thief.state === 'lift') return null;
        return dist2(g.pos, thief.pos) < 2.8 ? { label: 'Catch the pickpocket', run: () => this.finish() } : null;
      },
      finish() {
        this.done = true; unqueue(thief); thief.chair = null;
        walkTo(thief, PATROL, () => { thief.app = thief.saved; thief.thief = false; thief.state = 'toLodge'; });
        award(100, 'Caught the pickpocket! The wallet is back with its owner.'); emit('catch', thief.pos);
      },
      update(dt) {
        if ((this.hintT -= dt) <= 0) { this.hintT = 35; this.hint = `Last reported: ${activity(thief)}`; }
        return !this.done;
      },
      draw() {},
    };
    toast(`Thief! ${victim.name} has been pickpocketed.`);
    return m;
  }

  function lostKidMission() {
    const s = randomSpot(1.5), name = KIDS[Math.floor(rnd() * KIDS.length)];
    const ang = rnd() * 6.28, r = 3 + rnd() * 6;
    const kid = { pos: P3(s.p[0] + Math.cos(ang) * r, s.p[2] + Math.sin(ang) * r), yaw: rnd() * 6.28, app: { jacket: JACK[Math.floor(rnd() * JACK.length)], beanie: C.yellow, head: 'beanie' } };
    if (treeHit(kid.pos[0], kid.pos[2])) kid.pos = s.p;
    const m = {
      id: uid++, kind: 'lostkid', title: `Lost child: ${name}`, target: s.p, fuzzy: 12, kid, done: false, walking: false,
      text: `${name} (age 6) got separated from the ski school near ${s.run}. Search the area and take ${name} back.`,
      nearby(g) { return !this.done && dist2(g.pos, kid.pos) < 2.6 ? { label: `Take ${name} to ski school`, run: () => this.finish() } : null; },
      finish() { this.done = true; this.walking = true; award(60, `${name} is on the way back to ski school.`); emit('mission', kid.pos); },
      update(dt) {
        if (!this.walking) return true;
        const d = [SCHOOL[0] - kid.pos[0], SCHOOL[2] - kid.pos[2]], l = Math.hypot(d[0], d[1]);
        if (l < 0.5) return false;
        const st = Math.min(l, 2.2 * dt); kid.pos = P3(kid.pos[0] + d[0] / l * st, kid.pos[2] + d[1] / l * st); kid.yaw = Math.atan2(d[0], d[1]);
        return true;
      },
      draw() {
        const bob = this.walking ? Math.abs(Math.sin(G.t * 8)) * .04 : Math.abs(Math.sin(G.t * 3)) * .03;
        figure(add(kid.pos, [0, bob, 0]), kid.yaw, Object.assign({ scale: .6, arms: this.walking ? undefined : [[-.4, .2], [-2.4, .2]] }, kid.app));
      },
    };
    return m;
  }

  // the avalanche zones: the upper part of each off-piste line (fractions along it)
  const ZONES = [{ oi: 0, f0: 0.06, f1: 0.5 }, { oi: 1, f0: 0.04, f1: 0.45 }, { oi: 2, f0: 0.05, f1: 0.5 }, { oi: 3, f0: 0.05, f1: 0.45 }];
  function zoneName(z) { return OFFPS[z.oi].label; }
  function riskiestZone() {
    let best = ZONES[0], bn = -1;
    for (const z of ZONES) { const P = offPath(z.oi); const n = G.guests.filter((g) => g.state === 'ski' && G.paths[g.path] === P).length + rnd() * 2; if (n > bn) { bn = n; best = z; } }
    return best;
  }

  function controlMission() {
    const z = riskiestZone(), P = offPath(z.oi);
    const spots = [0.2, 0.5, 0.8].map((k, i) => ({ p: pointOn(P, z.f0 + (z.f1 - z.f0) * k * 0.6, (i - 1) * 1.6), done: false }));
    const m = {
      id: uid++, kind: 'control', title: 'Avalanche control', zone: z, spots, done: false,
      text: `The snowpack on ${zoneName(z)} is unstable. Place a charge at each of the 3 marked spots to release it safely.`,
      get target() { const s = spots.find((x) => !x.done); return s ? s.p : null; },
      nearby(g) {
        const s = spots.find((x) => !x.done && dist2(g.pos, x.p) < 2.8);
        return s ? { label: 'Place a charge', run: () => this.place(s) } : null;
      },
      place(s) {
        s.done = true; emit('charge', s.p);
        const left = spots.filter((x) => !x.done).length;
        if (left) toast(`Charge placed — ${left} to go.`);
        else {
          this.done = true; startSlide(z, false);
          M.risk = 0.08; award(80, `Controlled release on ${zoneName(z)} — the slope is safe again.`);
        }
      },
      update() { return !this.done; },
      draw() { for (const s of spots) if (!s.done) { beacon(s.p, C.yellow); W.cyl(add(s.p, [0, .5, 0]), [.08, 1, .08], C.red, MAT(.8)); } },
    };
    return m;
  }

  function avalancheMission(z) {
    const P = offPath(z.oi);
    startSlide(z, true);
    // caught: skiers on the slide path (never the player); otherwise ski tourers who were up there
    let victims = G.guests.filter((g) => !g.ctrl && g.state === 'ski' && G.paths[g.path] === P && g.d / P.len < z.f1 + 0.1).slice(0, 3);
    if (!victims.length) victims = G.guests.filter((g) => !g.ctrl && g.state === 'ski').slice(0, 1 + Math.floor(rnd() * 2));
    victims.forEach((g, i) => {
      unqueue(g); g.state = 'buried';
      g.pos = pointOn(P, z.f0 + (z.f1 - z.f0) * (0.55 + 0.4 * rnd()), (rnd() - .5) * P.w * 2.5);
      g.buriedYaw = rnd() * 6.28;
    });
    P.closed = G.t + 300;
    const me = G.sel && G.sel.ctrl && G.sel.state === 'player' && G.paths.some((p) => p === P) && dist2(G.sel.pos, pointOn(P, z.f1)) < 25;
    const m = {
      id: uid++, kind: 'avalanche', title: `Avalanche: ${zoneName(z)}`, zone: z, victims, left: AVY_TIME, done: false,
      text: `${victims.length} skier${victims.length > 1 ? 's are' : ' is'} buried on ${zoneName(z)}. Follow the beacon signals and dig them out!`,
      get target() { const v = victims.find((g) => g.state === 'buried'); return v ? v.pos : null; },
      nearby(g) {
        const v = victims.find((x) => x.state === 'buried' && dist2(g.pos, x.pos) < 2.6);
        return v ? { label: `Dig out ${v.name}`, run: () => this.dig(v) } : null;
      },
      dig(v) {
        walkTo(v, PATROL, () => { v.state = 'toLodge'; });
        emit('dig', v.pos);
        const left = victims.filter((x) => x.state === 'buried').length;
        if (left) award(60, `${v.name} is out! ${left} still buried.`);
        else { this.done = true; award(100 + Math.round(this.left / 2), 'Everyone is out — great rescue!'); }
      },
      update(dt) {
        if (this.done) return false;
        this.left -= dt;
        if (this.left <= 0) {
          for (const v of victims) if (v.state === 'buried') walkTo(v, PATROL, () => { v.state = 'toLodge'; });
          toast('The ski patrol reached the last buried skiers. Faster next time!');
          return false;
        }
        return true;
      },
      draw() {
        for (const v of victims) if (v.state === 'buried') {
          beacon(v.pos, C.red);
          // a hand and a ski pole sticking out of the snow
          wbeam(add(v.pos, [.2, 0, 0]), add(v.pos, [.35, .9, .2]), .035, C.dgrey, MAT(.9), 'cyl');
          W.sph(add(v.pos, [-.2, .15, 0]), [.16, .16, .16], v.app.glove || C.black, MAT(.6));
          W.box(add(v.pos, [-.2, .03, -.1]), [.14, .2, .14], v.app.jacket, MAT(.6));
        }
      },
    };
    toast(me ? `AVALANCHE on ${zoneName(z)} — that was close! Help dig out the others.` : `AVALANCHE on ${zoneName(z)}! ${victims.length} buried — 4 minutes to dig them out.`);
    emit('avalanche', pointOn(P, z.f0));
    return m;
  }

  // ---------- avalanches in motion ----------
  function startSlide(z, big) {
    const P = offPath(z.oi), f1 = big ? z.f1 : z.f0 + (z.f1 - z.f0) * 0.6;
    const chunks = [], sr = mulberry32((G.t * 1000) | 0);
    for (let i = 0; i < (big ? 170 : 90); i++) {
      const t = z.f0 + (f1 - z.f0) * Math.pow(sr(), 0.6), lat = (sr() - .5) * P.w * (2.2 + 3 * (t - z.f0));
      const p = pointOn(P, t, lat), s = .45 + sr() * .7;
      chunks.push({ t, p: [p[0], p[1] + s * .25, p[2]], s, r: sr() * 3 });
    }
    M.slides.push({ P, f0: z.f0, f1, k: 0, chunks, big });
  }

  // ---------- drawing helpers ----------
  function beacon(p, col) {
    const b = .5 + .5 * Math.sin(G.t * 5);
    ring([p[0], p[1] + .15, p[2]], 1.2 + b * .3, col, 1.6 + b * 1.6, 26);
    bang(add(p, [0, 2.6 + b * .2, 0]), col);
  }

  // ---------- public ----------
  function update(dt) {
    // risk climbs while people ski off-piste, faster in snowfall; a released slope resets it
    const off = G.guests.filter((g) => g.state === 'ski' && G.paths[g.path].off).length;
    M.risk = Math.min(1, M.risk + dt * (0.0009 * (G.lookName === 'snow' ? 3 : 1) + off * 0.00018));
    if (G.lookName === 'golden') M.risk = Math.max(0.05, M.risk - dt * 0.0006);
    const avyOn = M.list.some((m) => m.kind === 'avalanche'), controlOn = M.list.some((m) => m.kind === 'control');
    if (!avyOn && M.risk > 0.62 && rnd() < (M.risk - 0.62) * 0.03 * dt) { M.list.push(avalancheMission(riskiestZone())); M.risk = 0.2; }
    if (!avyOn && !controlOn && M.risk > 0.45) { M.list.push(controlMission()); toast('Avalanche risk is rising — a control mission is available.'); }
    // one side mission at a time
    if (!M.list.some((m) => ['snowmobile', 'pickpocket', 'lostkid'].includes(m.kind)) && (M.nextSide -= dt) <= 0) {
      const kinds = [snowmobileMission, pickpocketMission, lostKidMission];
      const m = kinds[Math.floor(rnd() * kinds.length)]();
      if (m) { M.list.push(m); if (m.kind !== 'pickpocket') toast(`New mission: ${m.title}`); emit('newmission', null); }
      M.nextSide = 25 + rnd() * 25;
    }
    for (const m of M.list.slice()) if (!m.update(dt)) { M.list.splice(M.list.indexOf(m), 1); M.completed++; }
    if (M.tracked && !M.list.includes(M.tracked)) M.tracked = null;
    // guests walking on a script
    for (const g of G.guests) if (g.state === 'scripted' && g.script) {
      if (stepTo(g, g.script.to, 2.4, dt)) { const then = g.script.then; g.script = null; g.state = 'toLodge'; then && then(); }
    }
    for (const s of M.slides) s.k = Math.min(1.6, s.k + dt / 7);
    for (const s of M.slides.slice()) if (s.k >= 1.6) { for (const c of s.chunks) M.debris.push({ p: c.p, s: c.s, r: c.r, t: 300 }); M.slides.splice(M.slides.indexOf(s), 1); }
    for (const d of M.debris) d.t -= dt;
    M.debris = M.debris.filter((d) => d.t > 0);
  }

  function draw() {
    for (const m of M.list) m.draw();
    for (const d of M.debris) W.box(d.p, [d.s, d.s * .6, d.s], d.r > 1.5 ? DEBRIS : DEBRIS2, MAT(.25), rY(d.r));
    // the slide: a front of tumbling snow along the line, the chunks it leaves behind it
    for (const s of M.slides) {
      const front = s.f0 + (s.f1 - s.f0) * Math.min(1, s.k);
      for (const c of s.chunks) if (c.t < front) W.box(c.p, [c.s, c.s * .6, c.s], c.r > 1.5 ? DEBRIS : DEBRIS2, MAT(.25), rY(c.r));
      if (s.k < 1.05) {
        const sr = mulberry32((G.t * 30) | 0);
        for (let i = 0; i < (s.big ? 160 : 80); i++) {
          const t = front - sr() * 0.1, lat = (sr() - .5) * s.P.w * 4, p = pointOn(s.P, Math.max(s.f0, t), lat), sz = .3 + sr() * .9;
          W.sph(add(p, [0, .3 + sr() * 2.2, 0]), [sz, sz * .8, sz], C.white, MAT(.1, .2), I3, false);
        }
      }
    }
  }

  function nearby(g) { for (const m of M.list) { const a = m.nearby(g); if (a) return Object.assign({ type: 'mission' }, a); } return null; }

  // the mission panel and the compass
  let hudT = 0;
  function hud() {
    if ((hudT++) % 6) return;
    const box = document.getElementById('missions');
    const lvl = Math.min(4, Math.floor(M.risk * 5));
    const chip = document.getElementById('risk');
    chip.textContent = `Avalanche ${lvl + 1} · ${DANGER[lvl]}`;
    chip.style.background = DANGER_COL[lvl]; chip.style.color = lvl === 1 ? '#0F172A' : '#fff';
    if (!M.tracked) M.tracked = M.list.find((m) => m.kind === 'avalanche') || M.list.find((m) => m.target) || null;
    const iso = G.mode === 'iso';
    // sit below the top bar (it wraps on narrow screens) and, while riding, below the rider's name
    let top = document.getElementById('top').getBoundingClientRect().bottom;
    for (const id of ['who', 'bLeave', 'nav']) document.getElementById(id).style.top = `${Math.round(top + 8)}px`;
    document.getElementById('bMap').style.top = `${Math.round(document.getElementById('bLeave').getBoundingClientRect().bottom + 6)}px`;
    // narrow screens: the compass goes under the rider's name instead of between
    if (innerWidth < 700) document.getElementById('nav').style.top = `${Math.round(document.getElementById('who').getBoundingClientRect().bottom + 6)}px`;
    if (!iso) top = Math.max(top, document.getElementById('who').getBoundingClientRect().bottom, document.getElementById('nav').getBoundingClientRect().bottom);
    box.style.top = `${Math.round(top + 8)}px`;
    document.getElementById('toast').style.top = `${Math.round(document.getElementById('top').getBoundingClientRect().bottom + 8)}px`;
    document.getElementById('toast').style.left = '50%';
    box.innerHTML = M.list.map((m) => {
      const time = m.kind === 'avalanche' ? ` <span class="mt">${Math.floor(m.left / 60)}:${String(Math.floor(m.left % 60)).padStart(2, '0')}</span>` : '';
      const hint = m.hint ? `<div class="mh">${m.hint}</div>` : '';
      const btns = iso && m.target ? `<div class="mb"><button data-show="${m.id}">Show</button><button data-ride="${m.id}">Ride there</button></div>` : '';
      return `<div class="mi${m === M.tracked ? ' on' : ''}${m.kind === 'avalanche' ? ' avy' : ''}" data-track="${m.id}"><b>${m.title}</b>${time}<div>${m.text}</div>${hint}${btns}</div>`;
    }).join('') || '<div class="mi idle">No missions right now — help fallen skiers while you wait.</div>';
    // compass toward the tracked mission while riding
    const nav = document.getElementById('nav');
    const g = G.sel, t = M.tracked && M.tracked.target;
    if (G.mode === 'fps' && g && t) {
      const E = eyeOf(g), dx = t[0] - g.pos[0], dz = t[2] - g.pos[2];
      const fwd = [Math.sin(E.yaw), Math.cos(E.yaw)], right = [-Math.cos(E.yaw), Math.sin(E.yaw)];
      const ang = Math.atan2(dx * right[0] + dz * right[1], dx * fwd[0] + dz * fwd[1]);
      nav.hidden = false;
      document.getElementById('navA').style.transform = `rotate(${ang}rad)`;
      document.getElementById('navT').textContent = `${M.tracked.title} · ${Math.round(Math.hypot(dx, dz) * 4)} m`;
    } else nav.hidden = true;
  }

  // panel buttons: track a mission, show it, or ride as the guest closest to it
  function onPanelClick(e) {
    const el = e.target.closest('[data-show],[data-ride],[data-track]');
    if (!el) return;
    const id = Number(el.dataset.show || el.dataset.ride || el.dataset.track), m = M.list.find((x) => x.id === id);
    if (!m) return;
    M.tracked = m; hudT = 0;
    const t = m.target;
    if (el.dataset.show && t) { G.iso.target = [t[0], t[1], t[2]]; G.iso.halfGoal = 12; }
    if (el.dataset.ride && t && G.mode === 'iso') {
      let best = null, bd = 1e9;
      for (const g of G.guests) {
        if (g.thief || !['ski', 'queue', 'toQueue', 'toPiste', 'toLodge'].includes(g.state)) continue;
        const d = dist2(g.pos, t);
        if (d < bd) { bd = d; best = g; }
      }
      if (best) { G.iso.target = [...best.pos]; enter(best); }
    }
  }
  addEventListener('DOMContentLoaded', () => document.getElementById('missions').addEventListener('click', onPanelClick));

  // start a mission now (from the console: MISSIONS.start('avalanche'))
  function start(kind) {
    const make = { snowmobile: snowmobileMission, pickpocket: pickpocketMission, lostkid: lostKidMission, control: controlMission, avalanche: () => avalancheMission(riskiestZone()) }[kind];
    const m = make && make(); if (m) M.list.push(m); return m;
  }
  return { state: M, update, draw, nearby, hud, start, risk: () => M.risk, zones: ZONES };
})();
