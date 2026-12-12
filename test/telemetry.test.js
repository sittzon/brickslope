// Telemetry: pages report to /api/log, the server logs what it sees of each connection; both go to the log and the file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createGameServer } from '../server.js';
import { helloMessage } from '../shared/protocol.js';

test('pages report to /api/log, and the server logs each connection', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'brickslope-')), file = join(dir, 'telemetry.jsonl'), lines = [];
  const srv = await createGameServer({ port: 0, host: '127.0.0.1', telemetryFile: file, log: (...a) => lines.push(a.join(' ')) });
  const url = `http://127.0.0.1:${srv.port}/api/log`;
  try {
    const post = (b) => fetch(url, { method: 'POST', body: typeof b === 'string' ? b : JSON.stringify(b) }).then((r) => r.status);
    assert.equal(await post({ dev: 'abc12345', ua: 'Test/1', info: { screen: '1x1' }, events: [{ t: 1200, k: 'error', m: 'TypeError: x\nat y' }, { t: 1300, k: 'net', m: 'connecting', n: 3 }] }), 204);
    assert.equal(await post('not json'), 400);
    assert.equal(await post({ dev: 'BAD ID!', events: [] }), 400);
    assert.equal((await fetch(url)).status, 405, 'nothing is read back');
    assert.equal(await post({ dev: 'abc12345', events: [], pad: 'x'.repeat(20000) }), 413);
    for (let i = 0; i < 30; i++) await post({ dev: 'flood123', events: [] });
    assert.equal(await post({ dev: 'flood123', events: [] }), 429, 'at most 30 a minute from one page');

    // a connection: open, refused for an old page, closed
    const ws = new WebSocket(`ws://127.0.0.1:${srv.port}/ws`); ws.binaryType = 'arraybuffer';
    await new Promise((r) => { ws.onopen = r; });
    const old = helloMessage(''); old[1] = 1; ws.send(old);
    await new Promise((r) => { ws.onclose = r; });
    await new Promise((r) => setTimeout(r, 100));
    await srv.telemetry.flush();

    assert.ok(lines.some((l) => l.startsWith('[client abc123] hello Test/1') && l.includes('screen=1x1')));
    assert.ok(lines.some((l) => l === '[client abc123] +1.2s error: TypeError: x ⏎ at y'));
    assert.ok(lines.some((l) => l.includes('net: connecting (×3)')));
    assert.ok(lines.some((l) => l.startsWith('[server] open ')));
    assert.ok(lines.some((l) => l.includes('[server] refused') && l.includes('why=old page') && l.includes('version=1')));
    assert.ok(lines.some((l) => l.includes('[server] close') && l.includes('code=4002')));
    const recs = readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    assert.ok(recs.some((r) => r.src === 'client' && r.k === 'error' && r.dev === 'abc12345'));
    assert.ok(recs.some((r) => r.src === 'server' && r.k === 'refused'));
  } finally { await srv.close(); }
});
