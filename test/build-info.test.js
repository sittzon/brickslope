import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildInfo } from '../build-info.js';
import { createGameServer } from '../server.js';

const H = 'a'.repeat(39) + 'b';
test('build info from a checkout: loose ref, packed ref, detached, and the env winning', () => {
  const root = mkdtempSync(join(tmpdir(), 'bs-build-')), git = join(root, '.git');
  mkdirSync(join(git, 'refs/heads'), { recursive: true });
  writeFileSync(join(git, 'HEAD'), 'ref: refs/heads/main\n');
  writeFileSync(join(git, 'refs/heads/main'), H + '\n');
  assert.deepEqual(buildInfo(root, {}), { commit: H, short: 'aaaaaaa', branch: 'main' });
  writeFileSync(join(git, 'HEAD'), 'ref: refs/heads/qa\n');
  writeFileSync(join(git, 'packed-refs'), `# pack-refs\n${H} refs/heads/qa\n`);
  assert.equal(buildInfo(root, {}).branch, 'qa'); assert.equal(buildInfo(root, {}).commit, H);
  writeFileSync(join(git, 'HEAD'), H + '\n');
  assert.equal(buildInfo(root, {}).branch, null);
  assert.deepEqual(buildInfo(root, { GIT_COMMIT: 'C0FFEE1', GIT_BRANCH: 'docker' }), { commit: 'c0ffee1', short: 'c0ffee1', branch: 'docker' });
  assert.deepEqual(buildInfo(join(root, 'none'), {}), { commit: null, short: null, branch: null });
});

test('/api/status says which build the server runs', async () => {
  const srv = await createGameServer({ port: 0, host: '127.0.0.1' });
  try {
    const st = await (await fetch(`http://127.0.0.1:${srv.port}/api/status`)).json();
    assert.ok('build' in st && 'short' in st.build);
  } finally { await srv.close(); }
});
