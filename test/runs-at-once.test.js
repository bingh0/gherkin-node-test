// @ts-check
'use strict';
// test/runs-at-once.test.js -- unit 32 (D172, D173): six runs of one project at once, real processes,
// round after round. Before D172 a run cleared the short-lived file another live run had just written
// and had not yet renamed, and that run ended red with ENOENT (seen: 29 of 240 runs on a loaded
// machine). Not on Windows: there a shared file in use is a different matter (test/rename-retry.test.js).
// The window of that fault is the moment between a write and its rename, microseconds on a quiet
// machine (0 red in 1440 runs before the change, at a load of 5; 32 of 240 at a load of 24). So every run
// here stands still 20 ms before each rename, as a loaded machine makes one do: real processes and a
// real file system, only the timing stretched. The other half of the proof is deterministic
// (test/rename-retry.test.js, "a second run that begins placing during the wait").
// Node only: it spawns `node`. The functions that place are the same on every runtime, their callers are not (vitest's
// reporter places from the main process, Deno from its own end hook), and runs at once through those are not pinned.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const { spawn } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'fixtures', '.manifest-out', 'runs-at-once');
const isBun = !!process.versions.bun;
const isDeno = !!(/** @type {any} */ (globalThis).Deno?.version?.deno);
const SKIP = isBun || isDeno ? 'spawns node' : process.platform === 'win32' ? 'Linux and macOS' : false;
const AT_ONCE = 6;
const ROUNDS = 20;
const EXPECTED = '{"run-manifest":1}\n{"file":"features/counter.feature","title":"the counter is saved","status":"passed"}\n';

/** @param {string} entry @returns {Promise<{ status: number | null, out: string }>} */
function run(entry) {
  const env = { ...process.env, NO_COLOR: '1' };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--require', path.join(path.dirname(entry), 'slow.js'), entry], { cwd: ROOT, env });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('error', reject);
    child.on('close', (status) => resolve({ status, out }));
  });
}

test(`D173: ${AT_ONCE} runs of one project at once, ${ROUNDS} rounds: every run is green, the manifest is whole and nothing is left beside it`, { skip: SKIP, timeout: 120000 }, async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const dir = fs.mkdtempSync(path.join(OUT, 'run-'));
  try {
    fs.mkdirSync(path.join(dir, 'features'));
    fs.writeFileSync(path.join(dir, 'features', 'counter.feature'),
      'Feature: counter\n\n  Scenario: the counter is saved\n    Given the counter is 0\n    When I add 2\n    Then the counter is 2\n');
    const entry = path.join(dir, 'run.entry.js');
    fs.writeFileSync(entry, `'use strict';\nconst path = require('node:path');\nconst { runFeatures } = require(${JSON.stringify(path.join(ROOT, 'index.js'))});\n`
      + `runFeatures(path.join(__dirname, 'features'), { counter: (reg) => {\n`
      + `reg.define(/^the counter is (\\d+)$/, (w, n) => { w.count = Number(n); });\nreg.define(/^I add (\\d+)$/, (w, n) => { w.count += Number(n); });\n`
      + `} }, { manifest: path.join(__dirname, 'run-manifest.ndjson') });\n`);
    fs.writeFileSync(path.join(dir, 'slow.js'), "const fs = require('node:fs');\nconst rename = fs.renameSync;\n"
      + 'fs.renameSync = (from, to) => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20); rename(from, to); };\n');
    const m = path.join(dir, 'run-manifest.ndjson');
    /** @type {string[]} */
    const red = [];
    for (let round = 0; round < ROUNDS; round += 1) {
      for (const r of await Promise.all(Array.from({ length: AT_ONCE }, () => run(entry)))) {
        if (r.status !== 0) red.push(r.out);
      }
      assert.strictEqual(fs.readFileSync(m, 'utf8'), EXPECTED, 'the manifest is whole after every round');
    }
    assert.strictEqual(red.length, 0, `${red.length} of ${AT_ONCE * ROUNDS} runs red; the first:\n${red[0]}`);
    assert.deepStrictEqual(fs.readdirSync(dir).sort(), ['features', 'run-manifest.ndjson', 'run.entry.js', 'slow.js']);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
