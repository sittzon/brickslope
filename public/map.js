// Brickslope resort map: a north-up overlay of the whole resort - shaded terrain, forest, runs, off-piste lines, lifts by
// kind, peaks, buildings, guests, the player and the missions. Toggle with the Map button, M, or View/Back on a pad.
// On top of it, one big picture button for each place worth going to (PLACES), for children who don't read yet: in the
// overview a tap flies there; while riding or driving it points the arrow at the top of the screen that way. The names
// of runs, lifts, peaks and stations are there for those who read them, behind the 🔤 button.
// In the overview, clicking the map itself moves the camera there.
'use strict';
// (Safari before 16 has no roundRect on a canvas: one radius for every corner is all the map needs)
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r = 0) {
    r = Math.max(0, Math.min(Array.isArray(r) ? r[0] || 0 : r, Math.abs(w) / 2, Math.abs(h) / 2));
    this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r);
    this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
  };
}
const MAP = (() => {
  const X0 = G0, Z0 = G0, SPAN = GS;           // the detailed grid: every lift and run is inside it
  const PX = 3;                                // base image pixels per cell
  let base = null, baseWorld = null, open = false, scale = 1, ox = 0, oy = 0, MW = 0;
  // the part of the grid the map shows: every run, lift and peak with a margin round it
  const view = (() => {
    const pts = [...PISTES.flatMap((p) => p.s), ...OFFPS.flatMap((o) => o.s), ...LIFTS.flatMap((l) => [l.A, l.B]), ...PEAKS.map((p) => p.p), ...TRACK.s];
    const m = 9, x0 = Math.max(X0, Math.min(...pts.map((p) => p[0])) - m), z0 = Math.max(Z0, Math.min(...pts.map((p) => p[1])) - m);
    const x1 = Math.min(X0 + SPAN, Math.max(...pts.map((p) => p[0])) + m), z1 = Math.min(Z0 + SPAN, Math.max(...pts.map((p) => p[1])) + m);
    return { x0, z0, w: x1 - x0, h: z1 - z0 };
  })();
  // the railway in stretches, each open or in a tunnel
  let runs = null;
  const railRuns = () => runs || (runs = (() => {
    const out = []; let cur = null;
    TRACK.pts.forEach((p, i) => { const open = !TRACK.tun[i]; if (!cur || cur[0] !== open) { if (cur) cur[1].push(p); cur = [open, [p]]; out.push(cur); } else cur[1].push(p); });
    cur[1].push(TRACK.pts[0]); return out;
  })());
  const cv = () => document.getElementById('map');
  // the places with a picture button: where (x, z), how close the camera goes, whether it is there at all now.
  // (fly: somewhere else to look at in the overview; pin: where on the map its button goes)
  // Other parts add theirs with MAP.addPlace.
  const mid = (st) => [st.mid[0] + st.side[0] * 3, st.mid[1] + st.side[1] * 3];
  const PLACES = [
    { id: 'village', icon: '🏠', name: 'Village', at: () => [56, 57], half: 14 },
    { id: 'school', icon: '🎓', name: 'Ski school', at: () => [38.6, 60], half: 9 },
    { id: 'pond', icon: '⛸️', name: 'Skating', at: () => [26, 59.5], half: 9 },
    { id: 'sled', icon: '🛷', name: 'Sledding', at: () => [22, 72], half: 11 },
    { id: 'train', icon: '🚂', name: 'Train', at: () => mid(STATIONS[0]), half: 11 },
    { id: 'summit', icon: '🏔️', name: 'Summit', at: () => [15, 15], half: 15 },
  ];
  const addPlace = (pl) => { PLACES.push(pl); placed = ''; };
  let placed = '', names = false, goal = null;
  try { names = localStorage.getItem('brickslope.mapnames') === '1'; } catch { /* no storage */ }
  const css = (c) => `rgb(${c.map((v) => Math.round(Math.min(1, v) * 255)).join(',')})`;
  const metres = (h) => Math.round(1150 + h * 42);   // brick units to a believable altitude

  function buildBase() {
    const n = SPAN * PX, img = document.createElement('canvas');
    img.width = img.height = n;
    const ctx = img.getContext('2d'), data = ctx.createImageData(n, n), d = data.data;
    const H = (x, z) => surfAt(x + .5, z + .5);
    for (let cz = 0; cz < SPAN; cz++) for (let cx = 0; cx < SPAN; cx++) {
      const x = X0 + cx, z = Z0 + cz, c = cellAt(x, z), h = H(x, z);
      // light from the north-west
      const gx = H(x + 1, z) - H(x - 1, z), gz = H(x, z + 1) - H(x, z - 1);
      const shade = Math.max(.62, Math.min(1.12, 1 + (-gx - gz) * 0.09));
      const sea = G.world === 'isle' && !isleIn(x + .5, z + .5);   // (round the floating island: sky)
      let col;
      if (sea) col = [150, 190, 228];
      else if (c.t === 'piste') col = [250, 252, 255];
      else if (c.t === 'path') col = [222, 212, 196];
      else if (c.t === 'ice') col = [176, 220, 238];
      else if (c.steep || c.t === 'rock') col = c.snowCap ? [214, 222, 232] : [128, 136, 145];
      else col = [226, 234, 243];
      const contour = !sea && Math.floor(h / 3) !== Math.floor(H(x + 1, z) / 3) || Math.floor(h / 3) !== Math.floor(H(x, z + 1) / 3);
      for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) {
        const o = ((cz * PX + j) * n + cx * PX + i) * 4;
        const k = contour && (i === PX - 1 || j === PX - 1) ? shade * .86 : shade;
        d[o] = Math.min(255, col[0] * k); d[o + 1] = Math.min(255, col[1] * k); d[o + 2] = Math.min(255, col[2] * k); d[o + 3] = 255;
      }
    }
    ctx.putImageData(data, 0, 0);
    ctx.fillStyle = '#1F5C3A';
    for (const t of TREES) {
      if (t[0] < X0 || t[1] < Z0 || t[0] >= X0 + SPAN || t[1] >= Z0 + SPAN) continue;
      if (G.world === 'isle' && !isleIn(t[0], t[1])) continue;
      ctx.beginPath(); ctx.arc((t[0] - X0) * PX, (t[1] - Z0) * PX, 1.3 * t[2] + .4, 0, 6.283); ctx.fill();
    }
    return img;
  }

  const mx = (x) => ox + (x - view.x0) * scale, my = (z) => oy + (z - view.z0) * scale;
  function line(ctx, pts, width, color, dash = null) {
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, mx(p[0]), my(p[1])));
    ctx.setLineDash(dash || []); ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke(); ctx.setLineDash([]);
  }
  function label(ctx, text, x, y, { color = '#0F172A', bg = 'rgba(255,255,255,.85)', size = 12, bold = false } = {}) {
    ctx.font = `${bold ? 700 : 600} ${size}px system-ui, sans-serif`;
    const w = ctx.measureText(text).width + 8;
    if (MW) x = Math.max(ox + w / 2 + 4, Math.min(ox + MW - w / 2 - 4, x));   // keep it on the map
    ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x - w / 2, y - size / 2 - 4, w, size + 8, 5); ctx.fill();
    ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + .5);
  }

  // the picture buttons, each as near its place as it can be without two of them touching (a finger's width on a phone)
  function layout() {
    const box = document.getElementById('places'), key = [ox, oy, scale, I18N.lang, PLACES.length, names].join();
    if (key === placed) return;
    placed = key;
    const size = Math.max(46, Math.min(64, scale * 11)), gap = size + (names ? 16 : 5), m = size / 2 + 3;
    const x0 = ox + m, x1 = ox + view.w * scale - m, y0 = oy + m, y1 = oy + view.h * scale - m;
    const q = PLACES.map((pl) => { const a = (pl.pin || pl.at)(); return { pl, x: mx(a[0]), y: my(a[1]), hx: mx(a[0]), hy: my(a[1]) }; });
    const inside = (o) => {
      o.x = Math.max(x0, Math.min(x1, o.x)); o.y = Math.max(y0, Math.min(y1, o.y));
      if (o.x > innerWidth - 62 - m && o.y < 62 + m) o.y = 62 + m;   // (clear of ✕ and 🔤)
      if (o.x < 62 + m && o.y < 62 + m) o.y = 62 + m;
    };
    for (let it = 0; it < 240; it++) {
      for (const o of q) { o.x += (o.hx - o.x) * .04; o.y += (o.hy - o.y) * .04; }
      for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) {
        const a = q[i], b = q[j]; let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d >= gap) continue;
        if (d < .01) { dx = 1; dy = .3; d = 1; }
        const k = (gap - d) / 2 / d; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k;
      }
      q.forEach(inside);
    }
    box.innerHTML = '';
    for (const o of q) {
      const b = document.createElement('button');
      b.style.cssText = `left:${Math.round(o.x)}px;top:${Math.round(o.y)}px;width:${size}px;height:${size}px;font-size:${Math.round(size * .56)}px`;
      b.setAttribute('aria-label', tr(o.pl.name)); b.dataset.place = o.pl.id; b.textContent = o.pl.icon;
      if (names) { const t = document.createElement('span'); t.textContent = tr(o.pl.name); b.appendChild(t); }
      b.onclick = () => go(o.pl);
      box.appendChild(b);
    }
  }
  const spot = (pl) => { const a = pl.at(); return [a[0], pl.y ? pl.y() : hAt(a[0], a[1]), a[1]]; };
  // off to a place: the camera glides there, or the arrow shows the way while riding
  function go(pl) {
    toggle(false);
    if (G.mode === 'iso') { document.getElementById('card').hidden = true; flyTo(pl.fly ? spot({ at: pl.fly }) : spot(pl), pl.half); toast(`${pl.icon} ${tr(pl.name)}`); }
    else { goal = pl; toast(tr('{place}: follow the arrow!', { place: `${pl.icon} ${tr(pl.name)}` })); }
    emit('place', null);
  }
  // where the arrow goes: { p, text }, or null; there (or off the snow): no more arrow
  function guide() {
    if (!goal) return null;
    const me = G.mode === 'drive' ? DRIVE.pos() : G.mode === 'fps' && G.sel ? G.sel.pos : null;
    if (!me) { if (G.mode === 'iso') goal = null; return null; }
    if (onSky(me[0], me[2])) return goal.id === 'sky' ? (goal = null) : { p: SKYISLE.dockP(), text: `🎈 ${tr('Home')}` };   // (up on Penguin Island: by balloon first)
    const p = spot(goal);
    if (Math.hypot(p[0] - me[0], p[2] - me[2]) < (goal.near || 9)) { toast(tr('{place}: here we are!', { place: `${goal.icon} ${tr(goal.name)}` })); emit('mission', me); goal = null; return null; }
    return { p, text: `${goal.icon} ${tr(goal.name)}` };
  }

  function draw() {
    const c = cv(), ctx = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
    const W = innerWidth, H = innerHeight;
    if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(15,23,42,.72)'; ctx.fillRect(0, 0, W, H);
    scale = Math.min((W - 24) / view.w, (H - 24) / view.h);
    const mw = view.w * scale, mh = view.h * scale;
    ox = (W - mw) / 2; oy = (H - mh) / 2; MW = mw;
    if (!base || baseWorld !== G.world) { base = buildBase(); baseWorld = G.world; }
    ctx.save(); ctx.beginPath(); ctx.roundRect(ox, oy, mw, mh, 14); ctx.clip();
    ctx.imageSmoothingEnabled = true; ctx.drawImage(base, (view.x0 - X0) * PX, (view.z0 - Z0) * PX, view.w * PX, view.h * PX, ox, oy, mw, mh);
    const s = scale;

    // runs: a white casing, then the colour
    for (const P of PISTES) { line(ctx, P.s, (P.w * 2 + .8) * s, 'rgba(255,255,255,.95)'); line(ctx, P.s, Math.max(2, P.w * .9 * s), css(P.col)); }
    for (const o of OFFPS) line(ctx, o.s, Math.max(1.5, .55 * s), '#F97316', [6, 5]);
    // the railway round the island (faint where it runs in a tunnel), its stations and the trains
    for (const [open, pts] of railRuns()) {
      if (open) { line(ctx, pts, Math.max(3, 1.3 * s), '#5B3A21'); line(ctx, pts, Math.max(1, .45 * s), '#C5CBD1', [3, 3]); }
      else line(ctx, pts, Math.max(2, .8 * s), 'rgba(91,58,33,.45)', [4, 4]);
    }
    for (const st of STATIONS) label(ctx, names ? `🚉 ${tr(st.name)}` : '🚉', mx(st.mid[0] + st.side[0] * 5), my(st.mid[1] + st.side[1] * 5), { size: 11, bold: true });
    TRAINS.forEach((t, k) => { const c = carPose((t.S || trainAt(k)).s, 1); label(ctx, '🚂', mx(c.x), my(c.z), { size: 14 }); });
    // lifts by kind
    LIFTS.forEach((l, i) => {
      const T = LIFT_TYPES[l.type], a = [mx(l.A[0]), my(l.A[1])], b = [mx(l.B[0]), my(l.B[1])];
      ctx.lineCap = 'round';
      if (T.kind === 'gondola') { line(ctx, [l.A, l.B], 5, '#0F172A'); line(ctx, [l.A, l.B], 2, css(l.col)); }
      else if (T.kind === 'tbar') line(ctx, [l.A, l.B], 2, '#0F172A', [3, 3]);
      else {
        line(ctx, [l.A, l.B], 2.5, '#0F172A');
        const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = -dy / L * 4, ny = dx / L * 4;
        ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 1.5;
        for (let t = .1; t < .95; t += 8 / L * 2) { ctx.beginPath(); ctx.moveTo(a[0] + dx * t - nx, a[1] + dy * t - ny); ctx.lineTo(a[0] + dx * t + nx, a[1] + dy * t + ny); ctx.stroke(); }
      }
      for (const p of [a, b]) { ctx.fillStyle = css(l.col); ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 1.5; ctx.fillRect(p[0] - 4, p[1] - 4, 8, 8); ctx.strokeRect(p[0] - 4, p[1] - 4, 8, 8); }
      // the moving carriers on the way up
      const lf = G.lifts[i];
      for (const ch of lf.chairs) if (ch.s < lf.up.len) { const p = polyAt(lf.up, ch.s); ctx.fillStyle = ch.riders.length ? '#0F172A' : 'rgba(15,23,42,.35)'; ctx.fillRect(mx(p[0]) - 1.5, my(p[2]) - 1.5, 3, 3); }
    });
    // buildings
    ctx.fillStyle = '#7A3F1E';
    for (const h of [[52, 54, 7, 6], [10.5, 10.5, 5.5, 4.5], [45, 57, 3, 3], ...HUTS]) ctx.fillRect(mx(h[0]), my(h[1]), h[2] * s, h[3] * s);
    // guests
    for (const g of G.guests) {
      if (g.state === 'inside' || g.state === 'buried' || g.ctrl) continue;
      ctx.fillStyle = g.state === 'fallen' ? '#EF4444' : css(g.app.jacket);
      ctx.beginPath(); ctx.arc(mx(g.pos[0]), my(g.pos[2]), g.state === 'fallen' ? 3 : 1.8, 0, 6.283); ctx.fill();
    }
    // missions
    const pulse = 6 + 3 * Math.sin(performance.now() / 180);
    for (const m of MISSIONS.state.list) {
      const t = m.target; if (!t) continue;
      const x = mx(t[0]), y = my(t[2]), r = m.fuzzy ? m.fuzzy * s : pulse;
      ctx.strokeStyle = m.kind === 'slide' ? '#38BDF8' : '#F97316'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.stroke();
      if (m.fuzzy) { ctx.fillStyle = 'rgba(249,115,22,.15)'; ctx.fill(); }
      label(ctx, names ? `${m.icon} ${m.title}` : m.icon, x, y - r - 12, { bg: m.kind === 'slide' ? '#0284C7' : '#F97316', color: '#fff', size: names ? 11 : 16, bold: true });
    }
    // the toys
    const ICON = { snowman: '⛄', ramp: '🚩', cocoa: '☕', fireworks: '🎆' };
    ctx.font = '16px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const t of TOYS.items) ctx.fillText(ICON[t.kind] || '', mx(t.p[0]), my(t.p[2]));
    // peaks
    for (const pk of PEAKS) {
      let best = pk.p, bh = -1;   // the highest point near the named centre
      for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) { const h = surfAt(pk.p[0] + dx, pk.p[1] + dz); if (h > bh) { bh = h; best = [pk.p[0] + dx, pk.p[1] + dz]; } }
      const x = mx(best[0]), y = my(best[1]);
      ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + 7, y + 5); ctx.lineTo(x - 7, y + 5); ctx.closePath(); ctx.fill();
      if (names) label(ctx, `${tr(pk.name)} ${metres(bh)} m`, x, y - 19, { bold: true });
    }
    // run and lift names
    const roomy = names && scale > 3.2;   // a small map (a phone) keeps only peaks and lifts named
    if (roomy) for (const P of PISTES) { const q = P.s[Math.floor(P.s.length * .45)]; label(ctx, tr(P.label), mx(q[0]), my(q[1]), { color: css(P.col).replace('rgb(250,252,255)', '#0F172A'), size: 10 }); }
    if (roomy) for (const o of OFFPS) { const q = o.s[Math.floor(o.s.length * .5)]; label(ctx, tr(o.label), mx(q[0]), my(q[1]), { color: '#C2410C', size: 10 }); }
    if (names) LIFTS.forEach((l) => { const T = LIFT_TYPES[l.type]; label(ctx, roomy ? `${tr(l.name)} (${tr(T.label)})` : tr(l.name), mx((l.A[0] + l.B[0]) / 2), my((l.A[1] + l.B[1]) / 2) + 12, { color: '#fff', bg: 'rgba(15,23,42,.85)', size: 10 }); });
    // friends (playing together): a dot in their colour with their animal, and their name
    for (const f of NET.friends()) {
      const x = mx(f.p[0]), y = my(f.p[2]);
      ctx.globalAlpha = f.what === 'view' ? 0.7 : 1;
      ctx.fillStyle = f.color; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, 11, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.font = '13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(f.animal, x, y + 1);
      label(ctx, `${f.name} ${f.icon}`, x, y + 22, { bg: f.color, color: '#fff', size: 11, bold: true });
      ctx.globalAlpha = 1;
    }
    // where you are: the rider, or the overview camera
    if (G.sel && G.mode !== 'iso') {
      const g = G.sel, x = mx(g.pos[0]), y = my(g.pos[2]), a = g.yaw;
      ctx.save(); ctx.translate(x, y); ctx.rotate(-a);
      ctx.fillStyle = '#F97316'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(7, -7); ctx.lineTo(0, -3); ctx.lineTo(-7, -7); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      label(ctx, tr('You'), x, y + 18, { bg: '#F97316', color: '#fff', size: 11, bold: true });
    } else if (G.mode === 'drive') {   // (driving a vehicle)
      const p = DRIVE.pos(), x = mx(p[0]), y = my(p[2]);
      ctx.save(); ctx.translate(x, y); ctx.rotate(-DRIVE.yaw());
      ctx.fillStyle = '#D3262C'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(7, -7); ctx.lineTo(0, -3); ctx.lineTo(-7, -7); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      label(ctx, `${DRIVE.icon} ${tr('You')}`, x, y + 18, { bg: '#D3262C', color: '#fff', size: 11, bold: true });
    } else {
      const I = G.iso, r = I.halfH * 1.2 * s;
      ctx.strokeStyle = 'rgba(15,23,42,.8)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.arc(mx(I.target[0]), my(I.target[2]), r, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
    layout();
    // legend and compass, with the names, where there is room
    if (!roomy) return;
    const lx = ox + 12, ly = oy + mh - 171;
    ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.roundRect(lx, ly, 184, 159, 10); ctx.fill();
    ctx.font = '700 13px system-ui, sans-serif'; ctx.fillStyle = '#0F172A'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('Brickslope', lx + 10, ly + 16);
    const rows = [[C.green, tr('Easy')], [C.blue, tr('Intermediate')], [C.red, tr('Advanced')], [C.black, tr('Expert')]];
    ctx.font = '600 11px system-ui, sans-serif';
    rows.forEach(([col, t], i) => { ctx.fillStyle = css(col); ctx.fillRect(lx + 10, ly + 34 + i * 17, 18, 5); ctx.fillStyle = '#0F172A'; ctx.fillText(t, lx + 36, ly + 37 + i * 17); });
    ctx.strokeStyle = '#F97316'; ctx.setLineDash([5, 4]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(lx + 10, ly + 105); ctx.lineTo(lx + 28, ly + 105); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillText(tr('Off-piste (unmarked)'), lx + 36, ly + 105);
    ctx.fillText(tr('Gondola  ━   Chairlift  ┼   T-bar  ┄'), lx + 10, ly + 124);
    ctx.fillText(tr(G.mode === 'iso' ? 'Click the map to look there' : 'M or Esc to close'), lx + 10, ly + 143);
    ctx.font = '700 14px system-ui, sans-serif'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.fillText('N', ox + mw - 22, oy + mh - 44); ctx.beginPath(); ctx.moveTo(ox + mw - 22, oy + mh - 34); ctx.lineTo(ox + mw - 16, oy + mh - 22); ctx.lineTo(ox + mw - 28, oy + mh - 22); ctx.closePath(); ctx.fill();
  }

  let last = 0;
  function update(now) { if (open && now - last > 66) { last = now; draw(); } }
  function toggle(on = !open) {
    open = on;
    document.getElementById('mapWrap').hidden = !on;
    document.getElementById('mapBtn').setAttribute('aria-pressed', String(on));
    if (on) { last = 0; draw(); }
  }
  addEventListener('DOMContentLoaded', () => {
    document.getElementById('mapBtn').onclick = () => toggle();
    document.getElementById('mapX').onclick = () => toggle(false);
    const nm = document.getElementById('mapN'); nm.setAttribute('aria-pressed', String(names));
    nm.onclick = () => { names = !names; nm.setAttribute('aria-pressed', String(names)); try { localStorage.setItem('brickslope.mapnames', names ? '1' : '0'); } catch { /* no storage */ } draw(); };
    document.getElementById('bMap').onclick = () => toggle();
    cv().addEventListener('click', (e) => {
      if (G.mode !== 'iso') return;
      const x = (e.clientX - ox) / scale + view.x0, z = (e.clientY - oy) / scale + view.z0;
      if (x < view.x0 || z < view.z0 || x > view.x0 + view.w || z > view.z0 + view.h) return;
      flyTo([x, hAt(x, z), z], Math.min(G.iso.halfGoal, 20));
      toggle(false);
    });
  });
  return { toggle, update, addPlace, guide, forget: () => { goal = null; }, isOpen: () => open };
})();
