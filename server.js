// Brickslope server: fieldkit's static host (brotli / gzip, ETags, a generated service worker whose version is a hash
// of every asset, so a deploy updates installed copies) for the game in public/ and the browser parts of fieldkit.
//
//   node server.js                 PORT (8080), HOST (0.0.0.0), DEV=1 to read files from disk on every request
//   createGameServer({ port: 0 })  tests: resolves once listening, with close()
import http from 'node:http';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStaticHost } from './fieldkit/server/static.js';
import { sendJson, requestPath } from './fieldkit/server/http.js';

const HERE = dirname(fileURLToPath(import.meta.url)), ENGINE = join(HERE, 'fieldkit');
// only the engine folders the page imports, so the service worker doesn't download the rest
const ENGINE_PARTS = ['core', 'client', 'audio', 'input'];

const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

export function createGameServer({ port = 8080, host = '0.0.0.0', dev = false, log = () => {} } = {}) {
  const statics = createStaticHost({
    mounts: [...ENGINE_PARTS.map((d) => [`/fieldkit/${d}/`, join(ENGINE, d)]), ['/', join(HERE, 'public')]],
    dev, log, headers: SECURITY_HEADERS,
    sw: { name: 'brickslope', bypass: ['/healthz'] },
  });
  const server = http.createServer((req, res) => {
    const pathname = requestPath(req);
    if (pathname === null) { res.writeHead(400); return res.end(); }
    if (pathname === '/healthz') return sendJson(res, 200, { ok: true });
    statics.serve(req, res, pathname);
  });
  return new Promise((resolve) => server.listen(port, host, () => resolve({
    server, port: server.address().port,
    close: () => new Promise((done) => { server.closeAllConnections?.(); server.close(done); }),
  })));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port = Number(process.env.PORT) || 8080;
  const { close } = await createGameServer({ port, host: process.env.HOST || '0.0.0.0', dev: !!process.env.DEV, log: console.log });
  console.log(`[brickslope] http://localhost:${port}`);
  for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => close().then(() => process.exit(0)));
}
