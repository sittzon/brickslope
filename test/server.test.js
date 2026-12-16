import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGameServer } from '../server.js';

test('serves the game, the engine modules, the manifest and a generated service worker', async () => {
  const srv = await createGameServer({ port: 0, host: '127.0.0.1' });
  const url = (p) => `http://127.0.0.1:${srv.port}${p}`;
  try {
    const page = await fetch(url('/'));
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-security-policy'), /default-src 'self'/);
    // the socket's own address named too (Safari before 16 doesn't count wss: as 'self')
    assert.match(page.headers.get('content-security-policy'), new RegExp(`connect-src 'self' wss://127\\.0\\.0\\.1:${srv.port} ws://127\\.0\\.0\\.1:${srv.port};`));
    const html = await page.text();
    assert.match(html, /rel="manifest"/);
    assert.match(html, /src="\/app\.js"/);

    for (const p of ['/game.js', '/i18n.js', '/missions.js', '/map.js', '/toys.js', '/animals.js', '/snow.js', '/patrol.js', '/skischool.js', '/trash.js', '/sleds.js', '/snowballs.js', '/liftfix.js', '/groups.js', '/wishes.js', '/events.js', '/build.js', '/drive.js', '/net.js', '/app.js', '/fieldkit/client/pwa.js', '/fieldkit/audio/core.js', '/fieldkit/input/devices.js', '/fieldkit/core/math.js', '/icon-192.png']) {
      assert.equal((await fetch(url(p))).status, 200, p);
    }
    assert.equal((await fetch(url('/fieldkit/server/static.js'))).status, 404, 'server code is not served');

    const manifest = await (await fetch(url('/manifest.webmanifest'))).json();
    assert.equal(manifest.start_url, '/');
    assert.ok(manifest.icons.some((i) => i.sizes === '512x512'));

    const sw = await fetch(url('/sw.js'));
    assert.equal(sw.headers.get('service-worker-allowed'), '/');
    const src = await sw.text();
    assert.match(src, /"name":"brickslope"/);
    assert.match(src, /"\/game\.js"/);
    assert.match(src, /"\/missions\.js"/);
    assert.match(src, /"\/toys\.js"/);
    assert.match(src, /"\/fieldkit\/client\/pwa\.js"/);

    assert.deepEqual(await (await fetch(url('/healthz'))).json(), { ok: true });
    const etag = page.headers.get('etag');
    assert.equal((await fetch(url('/'), { headers: { 'if-none-match': etag } })).status, 304);
  } finally { await srv.close(); }
});
