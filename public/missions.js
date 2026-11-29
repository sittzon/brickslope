// Brickslope missions: little jobs for young players, done by riding as a guest and pressing E (A on a pad, or the
// big button on a touch screen) near the target. Each one gives stars.
//   snowmobile   a patrol snowmobile is stuck beside a run: dig it out
//   lostkid      a child from the ski school is lost near a run: find them and walk them back
//   seek         hide and seek: find the guest wearing the golden crown
//   slide        a little snow slide on an off-piste line has caught some skiers: dig them out (no timer)
// Classic script, loaded after game.js: it uses the game's globals (G, hAt, figure, toast, ...) and TOYS.give.
// game.js calls MISSIONS.update(dt), MISSIONS.draw(), MISSIONS.nearby(g) and MISSIONS.hud().
'use strict';
const MISSIONS = (() => {
  const KIDS = ['Elsa', 'Tom', 'Liv', 'Max', 'Ebba', 'Noah', 'Alva', 'Leo'];
  const PATROL = [46.5, 2.4, 61.5];      // in front of the ski patrol hut
  const SCHOOL = [39.5, 0, 58];          // the magic carpet and cones
  const DEBRIS = hex('#BCCCDD'), DEBRIS2 = hex('#A9BCD0');

  const M = {
    list: [],          // active missions
    nextSide: 12,      // seconds until the next mission
    nextSlide: 150,    // seconds until a snow slide can happen
    debris: [],        // snow chunks left by slides: {p, s, t (seconds left)}
    slides: [],        // slides in motion
    tracked: null,     // the mission the arrow points to
    completed: 0,
  };
  let uid = 1;

  // ---------- helpers ----------
  const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const P3 = (x, z) => [x, hAt(x, z), z];
  const rnd = Math.random;
  const award = (stars, msg, pos) => TOYS.give(stars, msg, pos);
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
      id: uid++, kind: 'snowmobile', icon: '🚨', get title() { return tr('Stuck snowmobile'); }, target: s.p,
      yaw: s.yaw + 1.2, driving: 0, done: false,
      nearby(g) { return !this.done && dist2(g.pos, this.target) < 3.4 ? { label: tr('⛏️ Dig it out'), run: () => this.finish() } : null; },
      finish() { this.done = true; this.driving = 0.001; award(5, tr('The snowmobile is free!'), this.target); emit('mission', this.target); },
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

  // hide and seek: one guest puts on a golden crown; find them while riding as someone else
  function seekMission() {
    const pool = G.guests.filter((g) => !g.ctrl && !g.remote && !g.hiding && (g.state === 'ski' || g.state === 'queue' || g.state === 'lift'));
    if (!pool.length) return null;
    const who = pool[Math.floor(rnd() * pool.length)], saved = who.app.hat ?? null;
    who.app.hat = 'crown'; who.hiding = true;
    const m = {
      id: uid++, kind: 'seek', icon: '👑', get title() { return tr('Find {name}', { name: who.name }); }, who, done: false, swatch: who.app.jacket,
      get target() { return this.done ? null : who.pos; },
      nearby(g) {
        if (this.done || who.state === 'inside' || who.state === 'lift') return null;
        return dist2(g.pos, who.pos) < 3 ? { label: tr('🙌 Found {name}!', { name: who.name }), run: () => this.finish() } : null;
      },
      finish() {
        this.done = true; who.hiding = false; who.app.hat = saved; who.waveT = 3; who.cheerT = 0;
        award(5, tr('You found {name}!', { name: who.name }), who.pos); emit('catch', who.pos);
      },
      update() { return !this.done; },
      draw() {},
    };
    return m;
  }

  function lostKidMission() {
    const s = randomSpot(1.5), name = KIDS[Math.floor(rnd() * KIDS.length)];
    const ang = rnd() * 6.28, r = 3 + rnd() * 6;
    const kid = { pos: P3(s.p[0] + Math.cos(ang) * r, s.p[2] + Math.sin(ang) * r), yaw: rnd() * 6.28, app: { jacket: JACK[Math.floor(rnd() * JACK.length)], beanie: C.yellow, head: 'beanie' } };
    if (treeHit(kid.pos[0], kid.pos[2])) kid.pos = s.p;
    const m = {
      id: uid++, kind: 'lostkid', icon: '🧒', get title() { return tr('Find {name}', { name }); }, target: s.p, fuzzy: 12, kid, done: false, walking: false,
      nearby(g) { return !this.done && dist2(g.pos, kid.pos) < 2.6 ? { label: tr('🤝 Take {name} back', { name }), run: () => this.finish() } : null; },
      finish() { this.done = true; this.walking = true; award(5, tr('{name} is going back to ski school.', { name }), kid.pos); emit('mission', kid.pos); },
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

  // where slides happen: the upper part of each off-piste line (fractions along it)
  const ZONES = [{ oi: 0, f0: 0.06, f1: 0.5 }, { oi: 1, f0: 0.04, f1: 0.45 }, { oi: 2, f0: 0.05, f1: 0.5 }, { oi: 3, f0: 0.05, f1: 0.45 }];
  function busiestZone() {
    let best = ZONES[0], bn = -1;
    for (const z of ZONES) { const P = offPath(z.oi); const n = G.guests.filter((g) => g.state === 'ski' && G.paths[g.path] === P).length + rnd() * 2; if (n > bn) { bn = n; best = z; } }
    return best;
  }

  // a snow slide: one or two skiers end up stuck in the snow, waving a hand; dig them out, no hurry
  function slideMission(z) {
    const P = offPath(z.oi);
    startSlide(z, true);
    let victims = G.guests.filter((g) => !g.ctrl && !g.remote && !g.hiding && g.state === 'ski' && G.paths[g.path] === P && g.d / P.len < z.f1 + 0.1).slice(0, 2);
    if (!victims.length) victims = G.guests.filter((g) => !g.ctrl && !g.remote && !g.hiding && g.state === 'ski').slice(0, 1 + Math.floor(rnd() * 2));
    victims.forEach((g) => {
      unqueue(g); g.state = 'buried';
      g.pos = pointOn(P, z.f0 + (z.f1 - z.f0) * (0.55 + 0.4 * rnd()), (rnd() - .5) * P.w * 2.5);
      g.buriedYaw = rnd() * 6.28;
    });
    P.closed = G.t + 300;
    const n = victims.length;
    const m = {
      id: uid++, kind: 'slide', icon: '❄️', get title() { return tr('Snow slide!'); }, zone: z, victims, age: 0, done: false,
      get target() { const v = victims.find((g) => g.state === 'buried'); return v ? v.pos : null; },
      nearby(g) {
        const v = victims.find((x) => x.state === 'buried' && dist2(g.pos, x.pos) < 2.6);
        return v ? { label: tr('⛏️ Dig out {name}', { name: v.name }), run: () => this.dig(v) } : null;
      },
      dig(v) {
        walkTo(v, PATROL, () => { v.state = 'toLodge'; });
        v.waveT = 3; emit('dig', v.pos);
        const left = victims.filter((x) => x.state === 'buried').length;
        if (left) award(3, tr('{name} is out!', { name: v.name }), v.pos);
        else { this.done = true; award(5, tr('Everyone is out. Hooray!'), v.pos); }
      },
      update(dt) {
        if (this.done) return false;
        // nobody came for a long while: the ski patrol digs them out, quietly
        if ((this.age += dt) > 420) { for (const v of victims) if (v.state === 'buried') walkTo(v, PATROL, () => { v.state = 'toLodge'; }); return false; }
        return true;
      },
      draw() {
        for (const v of victims) if (v.state === 'buried') {
          beacon(v.pos, C.azure);
          // a waving hand and a ski pole sticking out of the snow
          const w = Math.sin(G.t * 6) * .15;
          wbeam(add(v.pos, [.2, 0, 0]), add(v.pos, [.35, .9, .2]), .035, C.dgrey, MAT(.9), 'cyl');
          W.sph(add(v.pos, [-.2 + w, .25, 0]), [.16, .16, .16], v.app.glove || C.black, MAT(.6));
          W.box(add(v.pos, [-.2, .06, -.1]), [.14, .26, .14], v.app.jacket, MAT(.6));
        }
      },
    };
    toast(`❄️ ${tr('Snow slide!')} ${tr(n > 1 ? 'Dig out {n} friends' : 'Dig out {n} friend', { n })}`);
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
    // now and then a slide comes down an off-piste line (more often while it snows)
    const slideOn = M.list.some((m) => m.kind === 'slide');
    if (!slideOn && (M.nextSlide -= dt * (G.lookName === 'snow' ? 2 : 1)) <= 0) { M.list.push(slideMission(busiestZone())); M.nextSlide = 180 + rnd() * 180; }
    // one other mission at a time
    if (!M.list.some((m) => ['snowmobile', 'seek', 'lostkid'].includes(m.kind)) && (M.nextSide -= dt) <= 0) {
      const kinds = [snowmobileMission, seekMission, lostKidMission];
      const m = kinds[Math.floor(rnd() * kinds.length)]();
      if (m) { M.list.push(m); toast(`${m.icon} ${m.title}`); emit('newmission', null); }
      M.nextSide = 20 + rnd() * 25;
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

  // the mission cards and the arrow
  let hudT = 0, lastHtml = '';
  function hud() {
    if ((hudT++) % 6) return;
    const box = document.getElementById('missions');
    if (!M.tracked) M.tracked = M.list.find((m) => m.kind === 'slide') || M.list.find((m) => m.target) || null;
    const iso = G.mode === 'iso';
    // one chip a mission: tap it to look there, 🎿 to ride as the guest nearest to it. Rebuilt only when it changes,
    // so a tap is never lost to a fresh copy of the button.
    const html = M.list.map((m) => {
      const sw = m.swatch ? `<i class="sw" style="background:${css(m.swatch)}"></i>` : '';
      const go = iso && m.target ? `<button data-ride="${m.id}" class="go">${tr('🎿 Go!')}</button>` : '';
      return `<div class="mi glass${m === M.tracked ? ' on' : ''}" data-show="${m.id}"><span class="me">${m.icon}</span>${sw}<b>${m.title}</b>${go}</div>`;
    }).join('');
    if (html !== lastHtml) { box.innerHTML = html; lastHtml = html; }
    box.hidden = !M.list.length;
    // the arrow toward the tracked mission while riding
    const nav = document.getElementById('nav');
    const g = G.sel, t = M.tracked && M.tracked.target;
    if (G.mode === 'fps' && g && t) {
      const E = eyeOf(g), dx = t[0] - g.pos[0], dz = t[2] - g.pos[2];
      const fwd = [Math.sin(E.yaw), Math.cos(E.yaw)], right = [-Math.cos(E.yaw), Math.sin(E.yaw)];
      const ang = Math.atan2(dx * right[0] + dz * right[1], dx * fwd[0] + dz * fwd[1]);
      nav.hidden = false;
      document.getElementById('navA').style.transform = `rotate(${ang}rad)`;
      const d = Math.hypot(dx, dz);
      document.getElementById('navT').textContent = `${M.tracked.icon} ${M.tracked.title}${d < 15 ? ` · ${tr('close!')}` : ''}`;
    } else nav.hidden = true;
  }
  const css = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`;

  // card buttons: track a mission, show it, or ride as the guest closest to it
  function onPanelClick(e) {
    const el = e.target.closest('[data-ride]') || e.target.closest('[data-show]');
    if (!el) return;
    const id = Number(el.dataset.ride || el.dataset.show), m = M.list.find((x) => x.id === id);
    if (!m) return;
    M.tracked = m; hudT = 0;
    if (G.mode !== 'iso') return;
    const t = m.target;
    if (el.dataset.show && t) { G.iso.target = [t[0], t[1], t[2]]; G.iso.halfGoal = 12; }
    if (el.dataset.ride && t) {
      let best = null, bd = 1e9;
      for (const g of G.guests) {
        if (g.hiding || g.remote || !['ski', 'queue', 'toQueue', 'toPiste', 'toLodge', 'toy'].includes(g.state)) continue;
        // not too close, for hide and seek
        const d = dist2(g.pos, t);
        if (d < bd && (m.kind !== 'seek' || d > 12)) { bd = d; best = g; }
      }
      if (best) { G.iso.target = [...best.pos]; enter(best); }
    }
  }
  addEventListener('DOMContentLoaded', () => document.getElementById('missions').addEventListener('click', onPanelClick));

  // start a mission now (from the console: MISSIONS.start('slide'))
  function start(kind) {
    const make = { snowmobile: snowmobileMission, seek: seekMission, lostkid: lostKidMission, slide: () => slideMission(busiestZone()) }[kind];
    const m = make && make(); if (m) M.list.push(m); return m;
  }
  return { state: M, update, draw, nearby, hud, start, zones: ZONES };
})();
