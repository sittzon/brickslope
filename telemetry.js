// Telemetry: what pages report about themselves (public/telemetry.js: errors, warnings, the connection's states, how
// long the start took), and what the server sees of each connection (resort.js). Every line goes to the server's log
// (docker logs) and, when a file is given (TELEMETRY_FILE), to a JSON-lines file kept under a size (the one before it
// kept as .1).
//
//   POST /api/log   { dev, ua, info?, events: [{ t, k, m, n? }] }   dev: a random id the page keeps; t: ms since the
//                   page started; k: kind (error, warn, net, boot, …); m: the message; n: how many times in a row
//
// Nothing is read back over HTTP: the log stays on the server.
import { appendFile, rename, stat, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

const MAX_BODY = 16 * 1024, MAX_EVENTS = 60, MAX_MSG = 600, PER_MINUTE = 30, FILE_MAX = 5 * 1024 * 1024;
const clip = (s, n = MAX_MSG) => String(s ?? '').replace(/[\r\n]+/g, ' ⏎ ').slice(0, n);

export function createTelemetry({ file = null, log = console.log } = {}) {
  const seen = new Map();   // device -> { n: posts this minute, at: the minute }
  let writing = Promise.resolve();

  function toFile(rec) {
    if (!file) return;
    const line = JSON.stringify(rec) + '\n';
    writing = writing.then(async () => {
      try {
        await mkdir(dirname(file), { recursive: true });
        const s = await stat(file).catch(() => null);
        if (s && s.size > FILE_MAX) await rename(file, file + '.1');
        await appendFile(file, line);
      } catch (e) { log('[telemetry] could not write', e.message); }
    });
  }

  // one line about the server's own side (resort.js: joins, closes, kicks)
  function server(kind, fields = {}) {
    log(`[server] ${kind} ${Object.entries(fields).map(([k, v]) => `${k}=${clip(v, 200)}`).join(' ')}`);
    toFile({ at: new Date().toISOString(), src: 'server', k: kind, ...fields });
  }

  function accept(body) {
    let d; try { d = JSON.parse(body); } catch { return 400; }
    if (!d || typeof d.dev !== 'string' || !/^[a-z0-9]{4,16}$/.test(d.dev) || !Array.isArray(d.events)) return 400;
    const minute = Math.floor(Date.now() / 60000), s = seen.get(d.dev) || { n: 0, at: minute };
    if (s.at !== minute) { s.n = 0; s.at = minute; }
    if (++s.n > PER_MINUTE) return 429;
    seen.set(d.dev, s);
    if (seen.size > 2000) seen.clear();   // (a minute's worth is all it needs)
    const at = new Date().toISOString(), dev = d.dev.slice(0, 6);
    if (d.info && typeof d.info === 'object') {
      const info = Object.fromEntries(Object.entries(d.info).slice(0, 20).map(([k, v]) => [clip(k, 30), clip(v, 200)]));
      log(`[client ${dev}] hello ${clip(d.ua, 200)} ${Object.entries(info).map(([k, v]) => `${k}=${v}`).join(' ')}`);
      toFile({ at, src: 'client', dev: d.dev, k: 'hello', ua: clip(d.ua, 300), info });
    }
    for (const e of d.events.slice(0, MAX_EVENTS)) {
      if (!e || typeof e !== 'object') continue;
      const t = Number(e.t) || 0, k = clip(e.k, 20), m = clip(e.m), n = Math.max(1, Math.min(9999, Number(e.n) || 1));
      log(`[client ${dev}] +${(t / 1000).toFixed(1)}s ${k}: ${m}${n > 1 ? ` (×${n})` : ''}`);
      toFile({ at, src: 'client', dev: d.dev, t, k, m, ...(n > 1 ? { n } : {}) });
    }
    return 204;
  }

  // the HTTP side: POST /api/log
  function handle(req, res) {
    if (req.method !== 'POST') { res.writeHead(405, { Allow: 'POST' }); return res.end(); }
    let size = 0; const parts = [];
    req.on('data', (c) => { size += c.length; if (size > MAX_BODY) { res.writeHead(413); res.end(); req.destroy(); } else parts.push(c); });
    req.on('end', () => { if (res.writableEnded) return; res.writeHead(accept(Buffer.concat(parts).toString('utf8'))); res.end(); });
  }

  return { handle, server, accept, flush: () => writing };
}
