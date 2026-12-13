// Telemetry: this page tells its server what goes wrong on it (telemetry.js on the server: the server's log). Errors,
// rejected promises, console errors and warnings, and what the game itself reports (TELEMETRY.log: the connection's
// states, how long the start took). Loaded first, so the game's own scripts are covered too.
//
// Sent in small batches (every few seconds while there is something, and when the page goes away); the same message
// again and again is sent once, with how many times. A page on a plain static host (no /api/log) stops trying.
const TELEMETRY = (() => {
  const T0 = performance.now(), MAX = 400, URL_ = '/api/log';
  let dev = '';
  try { dev = localStorage.getItem('brickslope.dev') || ''; if (!/^[a-z0-9]{8}$/.test(dev)) { dev = Math.random().toString(36).slice(2, 10).padEnd(8, '0'); localStorage.setItem('brickslope.dev', dev); } }
  catch { dev = Math.random().toString(36).slice(2, 10).padEnd(8, '0'); }
  let queue = [], sent = 0, off = false, hello = true, timer = 0;

  function info() {
    const n = navigator, s = screen;
    return { screen: `${s.width}x${s.height}@${devicePixelRatio}`, view: `${innerWidth}x${innerHeight}`, lang: n.language, cores: n.hardwareConcurrency || '?',
      mem: n.deviceMemory || '?', pwa: matchMedia('(display-mode: standalone)').matches || !!n.standalone, sw: !!(n.serviceWorker && n.serviceWorker.controller), online: n.onLine };
  }
  const text = (v) => { if (v instanceof Error) return `${v.name}: ${v.message}${v.stack ? ` @ ${String(v.stack).split('\n').slice(0, 3).join(' | ')}` : ''}`; if (typeof v === 'string') return v; try { return JSON.stringify(v); } catch { return String(v); } };

  function log(k, ...parts) {
    if (off) return;
    const m = parts.filter((v) => v !== '' && v != null).map(text).join(' ').slice(0, 600), last = queue[queue.length - 1];
    if (last && last.k === k && last.m === m) { last.n = (last.n || 1) + 1; return; }
    if (sent + queue.length >= MAX) return;
    queue.push({ t: Math.round(performance.now() - T0), k, m });
    if (!timer) timer = setTimeout(flush, k === 'error' ? 1000 : 4000);
  }

  function body() {
    const b = { dev, ua: navigator.userAgent, events: queue };
    if (hello) { b.info = info(); hello = false; }
    sent += queue.length; queue = [];
    return JSON.stringify(b);
  }
  function flush() {
    clearTimeout(timer); timer = 0;
    if (off || !queue.length) return;
    fetch(URL_, { method: 'POST', body: body(), headers: { 'Content-Type': 'application/json' }, keepalive: true, cache: 'no-store' })
      .then((r) => { if (r.status === 404 || r.status === 405) off = true; }).catch(() => {});
  }
  // the page going away (closed, another app): what is left, without waiting
  function flushNow() {
    if (off || !queue.length) return;
    clearTimeout(timer); timer = 0;
    try { if (navigator.sendBeacon && navigator.sendBeacon(URL_, new Blob([body()], { type: 'application/json' }))) return; } catch { /* below */ }
    flush();
  }

  addEventListener('error', (e) => log('error', e.error || `${e.message} @ ${e.filename}:${e.lineno}:${e.colno}`));
  addEventListener('unhandledrejection', (e) => log('error', 'unhandled rejection:', e.reason));
  for (const [name, k] of [['error', 'console'], ['warn', 'warn']]) {
    const orig = console[name].bind(console);
    console[name] = (...a) => { try { log(k, ...a); } catch { /* never in the way */ } orig(...a); };
  }
  addEventListener('pagehide', flushNow);
  document.addEventListener('visibilitychange', () => { log('page', document.visibilityState); if (document.visibilityState === 'hidden') flushNow(); });
  addEventListener('online', () => log('page', 'online'));
  addEventListener('offline', () => log('page', 'offline'));
  log('boot', 'page start', location.pathname);
  // which cached version the service worker holds (a stale page shows here)
  try { if (window.caches) caches.keys().then((k) => log('boot', 'caches', k.join(',') || '-')).catch(() => {}); } catch { /* none */ }

  // ---------- the start, in steps: mark(name) when one is done; report() once the game runs sends them as one line ----------
  const marks = [];
  function mark(name) { marks.push([name, performance.now()]); }
  function bootReport(extra = '') {
    let html = '', parts = [];
    try {
      const n = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
      if (n) html = `html ${Math.round(n.responseEnd)} ms · `;
      else if (performance.timing) { const t = performance.timing; html = `html ${t.responseEnd - t.navigationStart} ms · `; }
    } catch { /* none */ }
    let prev = T0;
    for (const [name, t] of marks) { parts.push(`${name} ${Math.round(t - prev)}`); prev = t; }
    log('boot', `steps (ms): ${html}telemetry.js at ${Math.round(T0)} · ${parts.join(' · ')}${extra ? ` · ${extra}` : ''} · total ${Math.round(performance.now())}`);
  }

  return { log, flush: flushNow, dev, mark, bootReport };
})();
