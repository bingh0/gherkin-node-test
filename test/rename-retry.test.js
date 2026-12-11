// @ts-check
'use strict';
// test/rename-retry.test.js -- unit 31: on Windows the rename that places a file is tried again for a
// short bounded time when it fails with EPERM, EBUSY or EACCES (another process holds the target or
// replaces it in the same instant); anywhere else, and for any other code, it is tried once.
//
// NOT JUDGED HERE: Windows itself. Every row below runs a child process in which
// fixtures/rename-stand-in/preload.js makes `process.platform` read what the row says and makes
// `fs.renameSync` fail with a chosen code a chosen number of times. The rows prove the logic (which
// codes, which platform, how often, how long, what is left on disk), not the file system of Windows.
// The proof that two real runs at once survive is the row "two runs of one project at once" in
// test/manifest-core.test.js, which CI's Windows lanes run.
// Node only: the child is `node` (the placing is the same code on every runtime; the Bun check's
// own rename is judged in-process by the last rows, which every runtime may run).
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const { spawn } = require('node:child_process');
const { performance } = require('node:perf_hooks');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'fixtures', '.manifest-out', 'rename-retry');
const PRELOAD = path.join(ROOT, 'fixtures', 'rename-stand-in', 'preload.js');
const isBun = !!process.versions.bun;
const isDeno = !!(/** @type {any} */ (globalThis).Deno?.version?.deno);
const SKIP = isBun || isDeno ? 'spawns node' : false;
const SEED = '{"run-manifest":1}\n{"file":"seed.feature","title":"already here","status":"passed"}\n';
const EXPECTED = '{"run-manifest":1}\n{"file":"features/counter.feature","title":"the counter is saved","status":"passed"}\n';
// The bound the owner was shown (about 2 s in all; marked in index.js for his review). The rows below measure against this number, not against the product's own constant, so a changed bound turns them red.
const RENAME_RETRY_BOUND_MS = 2000;

/** A fresh folder with the one-scenario project. @returns {{ dir: string, entry: string, m: string }} */
function project() {
  fs.mkdirSync(OUT, { recursive: true });
  const dir = fs.mkdtempSync(path.join(OUT, 'run-'));
  fs.mkdirSync(path.join(dir, 'features'));
  fs.writeFileSync(path.join(dir, 'features', 'counter.feature'),
    'Feature: counter\n\n  Scenario: the counter is saved\n    Given the counter is 0\n    When I add 2\n    Then the counter is 2\n');
  const entry = path.join(dir, 'run.entry.js');
  fs.writeFileSync(entry, `'use strict';\nconst path = require('node:path');\nconst { runFeatures } = require(${JSON.stringify(path.join(ROOT, 'index.js'))});\n`
    + `runFeatures(path.join(__dirname, 'features'), { counter: (reg) => {\n`
    + `reg.define(/^the counter is (\\d+)$/, (w, n) => { w.count = Number(n); });\nreg.define(/^I add (\\d+)$/, (w, n) => { w.count += Number(n); });\n`
    + `} }, { manifest: path.join(__dirname, 'run-manifest.ndjson') });\n`);
  const m = path.join(dir, 'run-manifest.ndjson');
  fs.writeFileSync(m, SEED);
  return { dir, entry, m };
}

/**
 * One run of the project in a child with the stand-in.
 * @param {{ entry: string, dir: string }} p @param {{ platform: string, code: string, refuse: number | 'always', finalOnly?: boolean, during?: string, clockBackMs?: number }} stand
 * @returns {Promise<{ status: number | null, out: string, tries: number, ms: number, stamps: number[] }>}
 */
function run(p, stand) {
  const log = path.join(p.dir, 'tries.log');
  const env = { ...process.env, NO_COLOR: '1', STAND_IN: JSON.stringify({ ...stand, log }) };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  const began = Date.now();
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--require', PRELOAD, p.entry], { cwd: ROOT, env });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('error', reject);
    child.on('close', (status) => {
      const stamps = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).map((l) => Number(l.split(' ')[0])) : [];
      resolve({ status, out, tries: stamps.length, ms: Date.now() - began, stamps });
    });
  });
}

/** What is in the project's folder, sorted. @param {string} dir */
const listing = (dir) => fs.readdirSync(dir).sort().filter((n) => !n.startsWith('tries.log'));
const CLEAN = ['features', 'run-manifest.ndjson', 'run.entry.js'];
// A placing that fails at the last rename keeps the pending file as the record (D132); the transient file (`.pending.<run id>`) is gone.
const KEPT = ['features', 'run-manifest.ndjson', 'run-manifest.ndjson.pending', 'run.entry.js'];

for (const code of ['EPERM', 'EBUSY', 'EACCES']) {
  test(`the logic of the retry (a stand-in, not Windows): on win32 a rename refused twice with ${code} is tried again, and the run is green with the manifest placed whole`, { skip: SKIP }, async () => {
    const p = project();
    try {
      const r = await run(p, { platform: 'win32', code, refuse: 2 });
      assert.strictEqual(r.status, 0, r.out);
      assert.strictEqual(fs.readFileSync(p.m, 'utf8'), EXPECTED, r.out);
      assert.deepStrictEqual(listing(p.dir), CLEAN);
      assert.strictEqual(r.tries, 4, 'two refused tries and the allowed one for the pending file, then the final rename: 2 + 1 + 1');
    } finally { fs.rmSync(p.dir, { recursive: true, force: true }); }
  });
}

test('the logic of the retry (a stand-in, not Windows): on win32 a rename refused every time ends red with manifest-placing-failed after about the bound, the transient file removed, the earlier manifest as it was', { skip: SKIP }, async () => {
  const p = project();
  try {
    const r = await run(p, { platform: 'win32', code: 'EPERM', refuse: 'always', finalOnly: true });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.match(r.out, /error\[manifest-placing-failed\]/, r.out);
    assert.match(r.out, /EPERM/, r.out);
    assert.strictEqual(fs.readFileSync(p.m, 'utf8'), SEED);
    assert.deepStrictEqual(listing(p.dir), KEPT);
    assert.ok(r.tries > 3, `retried: ${r.tries} tries`);
    assert.ok(r.tries <= 15, `the waits grow (10, 20, 40 ... ms): about 9 tries in 2 s, not hundreds: ${r.tries} tries`);
    // The waits as the run asked for them, not as measured: a loaded machine stretches a 10 ms wait past a 20 ms one (seen in CI).
    const asked = fs.readFileSync(path.join(p.dir, 'tries.log.waits'), 'utf8').split('\n').filter(Boolean).map(Number);
    assert.strictEqual(asked.length, r.tries - 1, `one wait between two tries: ${asked}`);
    asked.forEach((ms, i) => {
      if (i < asked.length - 1) assert.strictEqual(ms, 10 * 2 ** i, `each wait is twice the one before, from 10 ms: ${asked}`);
      else assert.ok(ms > 0 && ms <= 10 * 2 ** i, `the last wait is cut to what is left of the bound: ${asked}`);
    });
    const span = r.stamps[r.stamps.length - 1] - r.stamps[0];
    assert.ok(span >= RENAME_RETRY_BOUND_MS - 50, `not before about the bound: ${span} ms`);
    assert.ok(span <= RENAME_RETRY_BOUND_MS + 400, `not long after the bound (the last wait is cut): ${span} ms`);
    assert.match(r.out, new RegExp(`refusal #${r.tries},`), `the last error is the one thrown, not the first: ${r.out}`);
  } finally { fs.rmSync(p.dir, { recursive: true, force: true }); }
});

test('the logic of the retry (a stand-in, not Windows): the same refusal where the platform is not win32 is tried once and ends red at once', { skip: SKIP }, async () => {
  for (const platform of ['linux', 'darwin']) {
    const p = project();
    try {
      const r = await run(p, { platform, code: 'EPERM', refuse: 'always', finalOnly: true });
      assert.notStrictEqual(r.status, 0, r.out);
      assert.match(r.out, /error\[manifest-placing-failed\]/, r.out);
      assert.strictEqual(r.tries, 1, `${platform}: one try`);
      assert.strictEqual(fs.readFileSync(p.m, 'utf8'), SEED);
      assert.deepStrictEqual(listing(p.dir), KEPT);
    } finally { fs.rmSync(p.dir, { recursive: true, force: true }); }
  }
});

test('the logic of the retry (a stand-in, not Windows): another code (ENOSPC) on win32 is tried once and ends red at once', { skip: SKIP }, async () => {
  const p = project();
  try {
    const r = await run(p, { platform: 'win32', code: 'ENOSPC', refuse: 'always', finalOnly: true });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.match(r.out, /error\[manifest-placing-failed\]/, r.out);
    assert.strictEqual(r.tries, 1, 'one try');
    assert.strictEqual(fs.readFileSync(p.m, 'utf8'), SEED);
    assert.deepStrictEqual(listing(p.dir), KEPT);
  } finally { fs.rmSync(p.dir, { recursive: true, force: true }); }
});

test('the logic of the retry (a stand-in, not Windows): the bound is read on a clock that does not step back (the wall clock stepping back one second does not lengthen the wait)', { skip: SKIP }, async () => {
  const p = project();
  try {
    const r = await run(p, { platform: 'win32', code: 'EPERM', refuse: 'always', finalOnly: true, clockBackMs: 1000 });
    assert.notStrictEqual(r.status, 0, r.out);
    const span = r.stamps[r.stamps.length - 1] - r.stamps[0];
    assert.ok(span <= RENAME_RETRY_BOUND_MS + 400, `about the bound on a monotonic clock: ${span} ms`);
  } finally { fs.rmSync(p.dir, { recursive: true, force: true }); }
});

// A declared limit (unit 7, D171), pinned: the retry does not survive a second run that begins placing
// during the wait. The second run clears leftovers, which removes this run's transient file; the next
// try then fails with ENOENT, which is not retried. The manifest on disk is whole: the second run's.
for (const [where, finalOnly] of /** @type {const} */ ([['the pending file', false], ['the manifest', true]])) {
  test(`the logic of the retry (a stand-in, not Windows): a second run that begins placing during the wait for ${where} removes the transient file, and the first run ends red with ENOENT (a declared limit)`, { skip: SKIP }, async () => {
    const p = project();
    try {
      const r = await run(p, { platform: 'win32', code: 'EPERM', refuse: 1, finalOnly, during: p.entry });
      assert.notStrictEqual(r.status, 0, r.out);
      // Step 1 runs inside the run (the scenario fails); the last rename runs at the process end (the named line).
      if (finalOnly) assert.match(r.out, /error\[manifest-placing-failed\]/, r.out);
      assert.match(r.out, /ENOENT/, r.out);
      assert.strictEqual(fs.readFileSync(p.m, 'utf8'), EXPECTED, 'the second run placed a whole manifest');
      assert.strictEqual(r.tries, 2, 'the refused try, then the try that meets ENOENT: not retried again, ENOENT is not one of the three codes');
      assert.ok(!listing(p.dir).some((n) => /\.pending\.[0-9a-f-]{36}$/.test(n)), `no transient file left: ${listing(p.dir)}`);
    } finally { fs.rmSync(p.dir, { recursive: true, force: true }); }
  });
}

test('the logic of the retry (a stand-in, not Windows): a refusal of only the last rename (the manifest\'s own name) is retried too, and the pending file is removed afterwards', { skip: SKIP }, async () => {
  const p = project();
  try {
    const r = await run(p, { platform: 'win32', code: 'EBUSY', refuse: 3, finalOnly: true });
    assert.strictEqual(r.status, 0, r.out);
    assert.strictEqual(r.tries, 4);
    assert.strictEqual(fs.readFileSync(p.m, 'utf8'), EXPECTED);
    assert.deepStrictEqual(listing(p.dir), CLEAN);
  } finally { fs.rmSync(p.dir, { recursive: true, force: true }); }
});

// --- The Bun check's run record (writeRunRecord), in this process, on every runtime ---------------
// Here the stand-in is in this process: it replaces `process.platform` and `fs.renameSync` for the
// length of one call and puts both back. Same limit: it proves the logic, not Windows.
const { writeRunRecord } = require('../index').bunCheck;

/**
 * Run `fn` where the platform reads `platform` and the renames fail `refuse` times with `code`; each
 * refusal's message carries its number. The count is kept in `seen`, which a throwing `fn` does not lose.
 * @param {{ platform: string, code: string, refuse: number | 'always' }} stand @param {{ tries: number }} seen @param {() => void} fn
 */
function withStandIn(stand, seen, fn) {
  const realRename = fs.renameSync;
  const platform = Object.getOwnPropertyDescriptor(process, 'platform');
  Object.defineProperty(process, 'platform', { value: stand.platform, configurable: true });
  fs.renameSync = /** @type {any} */ ((/** @type {any} */ from, /** @type {any} */ to) => {
    seen.tries += 1;
    if (stand.refuse === 'always' || seen.tries <= stand.refuse) {
      throw Object.assign(new Error(`${stand.code}: stand-in refusal #${seen.tries}`), { code: stand.code });
    }
    return realRename(from, to);
  });
  try { fn(); } finally {
    fs.renameSync = realRename;
    if (platform) Object.defineProperty(process, 'platform', platform);
  }
}

for (const code of ['EPERM', 'EBUSY', 'EACCES']) {
  test(`the logic of the retry (a stand-in, not Windows): the Bun check's run record refused twice with ${code} on win32 is tried again and written whole, with no transient file left`, () => {
    fs.mkdirSync(OUT, { recursive: true });
    const dir = fs.mkdtempSync(path.join(OUT, 'record-'));
    try {
      const file = path.join(dir, 'claim.json');
      const seen = { tries: 0 };
      withStandIn({ platform: 'win32', code, refuse: 2 }, seen, () => writeRunRecord(file, { testFile: 'a.test.js' }));
      assert.strictEqual(seen.tries, 3);
      assert.strictEqual(fs.readFileSync(file, 'utf8'), '{"testFile":"a.test.js"}');
      assert.deepStrictEqual(fs.readdirSync(dir), ['claim.json']);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
}

test('the logic of the retry (a stand-in, not Windows): the Bun check\'s run record refused every time on win32 throws the last error after about the bound; on another platform after one try', () => {
  fs.mkdirSync(OUT, { recursive: true });
  const dir = fs.mkdtempSync(path.join(OUT, 'record-'));
  try {
    const file = path.join(dir, 'claim.json');
    const began = performance.now();
    const seen = { tries: 0 };
    assert.throws(() => withStandIn({ platform: 'win32', code: 'EPERM', refuse: 'always' }, seen, () => writeRunRecord(file, {})),
      (/** @type {any} */ e) => e.code === 'EPERM' && e.message.includes(`refusal #${seen.tries}`) && seen.tries > 3 && seen.tries <= 15, 'the last error is thrown, after a few tries');
    const ms = performance.now() - began;
    assert.ok(ms >= RENAME_RETRY_BOUND_MS - 50 && ms <= RENAME_RETRY_BOUND_MS + 400, `about the bound: ${ms} ms`);
    assert.ok(!fs.existsSync(file));
    const began2 = performance.now();
    const seen2 = { tries: 0 };
    assert.throws(() => withStandIn({ platform: 'linux', code: 'EPERM', refuse: 'always' }, seen2, () => writeRunRecord(file, {})), { code: 'EPERM' });
    assert.ok(performance.now() - began2 < 500, 'at once');
    assert.strictEqual(seen2.tries, 1, 'one try');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
