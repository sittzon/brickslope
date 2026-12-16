// Brickslope server: fieldkit's static host (brotli / gzip, ETags, a generated service worker whose version is a hash
// of every asset, so a deploy updates installed copies) for the game in public/ and the browser parts of fieldkit,
// and the shared resort (resort.js) that devices playing together join over a WebSocket at /ws.
//
//   node server.js                 PORT (8080), HOST (0.0.0.0), DEV=1 to read files from disk on every request,
//                                  PUBLIC_URL (the address other devices use, when the server can't see it: Docker),
//                                  TOYS_FILE to keep the toys on the snow across restarts, TELEMETRY_FILE to keep
//                                  what pages report and what the server sees of each connection (telemetry.js)
//   createGameServer({ port: 0 })  tests: resolves once listening, with close()
import http from 'node:http';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStaticHost } from './fieldkit/server/static.js';
import { sendJson, requestPath, lanAddresses } from './fieldkit/server/http.js';
import { attachWebSockets } from './fieldkit/server/sockets.js';
import { startLoop } from './fieldkit/server/loop.js';
import { Resort } from './resort.js';
import { buildInfo } from './build-info.js';
import { createTelemetry } from './telemetry.js';
import { TICK_RATE, MAX_PLAYERS } from './shared/protocol.js';

const HERE = dirname(fileURLToPath(import.meta.url)), ENGINE = join(HERE, 'fieldkit');
// only the engine folders the page imports, so the service worker doesn't download the rest
const ENGINE_PARTS = ['core', 'wire', 'client', 'audio', 'input', 'gfx', 'quality'];

// The policy names the WebSocket's own address as well: Safari before 16 doesn't count ws: / wss: to the same host as
// 'self', and refuses the socket outright (the page then tries again forever). So it is made for each request, from
// the host the page came from.
const CSP = (host) => {
  const h = /^[a-z0-9.-]+(:\d{1,5})?$/i.test(host || '') ? host : null;
  return `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'${h ? ` wss://${h} ws://${h}` : ''}; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`;
};
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

export { CSP };
export function createGameServer({ port = 8080, host = '0.0.0.0', dev = false, toysFile = null, publicUrl = null, telemetryFile = null, grace = {}, log = () => {} } = {}) {
  const telemetry = createTelemetry({ file: telemetryFile, log });
  const resort = new Resort({ toysFile, log, telemetry, ...grace });
  const statics = createStaticHost({
    mounts: [...ENGINE_PARTS.map((d) => [`/fieldkit/${d}/`, join(ENGINE, d)]), ['/shared/', join(HERE, 'shared')], ['/', join(HERE, 'public')]],
    dev, log, headers: SECURITY_HEADERS,
    // (the worker keeps each page with its headers: a new policy makes a new version, or installed copies keep the old)
    // (the sound files are lazy: each device downloads and keeps only the format it plays, .ogg or .m4a, on first use)
    sw: { name: 'brickslope', bypass: ['/healthz', '/api', '/ws'], lazy: ['/sounds/'], salt: CSP('host') + JSON.stringify(SECURITY_HEADERS) },
  });
  const build = buildInfo(HERE);
  const server = http.createServer((req, res) => {
    const pathname = requestPath(req);
    if (pathname === null) { res.writeHead(400); return res.end(); }
    if (pathname === '/healthz') return sendJson(res, 200, { ok: true });
    res.setHeader('Content-Security-Policy', CSP(req.headers.host));
    // which build this is (the git commit and branch, shown in ⚙️)
    if (pathname === '/api/status') return sendJson(res, 200, { build });
    // what pages report about themselves (errors, the connection's states): to the server's log
    if (pathname === '/api/log') return telemetry.handle(req, res);
    // where other devices on the network can open the game (shown under ⚙️), and how many are playing
    // (in a container the server only sees its own network: PUBLIC_URL says where the host can be reached)
    if (pathname === '/api/lan') return sendJson(res, 200, { addresses: publicUrl ? [publicUrl] : lanAddresses(server.address().port).map((a) => a.url), players: resort.players.size });
    statics.serve(req, res, pathname);
  });
  // (a family's devices often share one address behind the router)
  const sockets = attachWebSockets(server, { path: '/ws', maxPerIp: MAX_PLAYERS + 2, onConnection: (ws, ip) => resort.connect(ws, ip) });
  const loop = startLoop({ rate: TICK_RATE, step: () => resort.update(), bytes: () => resort.stats.bytesTotal, log });
  return new Promise((resolve) => server.listen(port, host, () => resolve({
    server, resort, telemetry, port: server.address().port,
    close: () => new Promise((done) => { loop.stop(); for (const c of sockets.conns) c.terminate(); server.closeAllConnections?.(); server.close(done); }),
  })));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port = Number(process.env.PORT) || 8080;
  const { close } = await createGameServer({ port, host: process.env.HOST || '0.0.0.0', dev: !!process.env.DEV, toysFile: process.env.TOYS_FILE || null, telemetryFile: process.env.TELEMETRY_FILE || null, publicUrl: process.env.PUBLIC_URL || null, log: console.log });
  console.log(`[brickslope] http://localhost:${port}`);
  for (const a of lanAddresses(port)) console.log(`[brickslope] on the network: ${a.url}`);
  for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => close().then(() => process.exit(0)));
}
