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
const { spawn, spawnSync } = require('node:child_process');
const os = require('node:os');
const { performance } = require('node:perf_hooks');
const { manifestFiles } = require('../index');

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
// The upper limit of a measured span, first try to last. The span holds the waits alone (no start or end of a process), but a
// slow machine stretches each of them: up to 2965 ms was measured on a CI macOS runner. So the limit is just under twice the
// bound, which a wait of twice the bound cannot meet. That the waits asked for add up to the bound is asserted beside it.
const RENAME_RETRY_CEILING_MS = 2 * RENAME_RETRY_BOUND_MS - 100;
/** The sum of the waits a child run asked for (the stand-in's record). @param {string} dir */
const waitedIn = (dir) => fs.readFileSync(path.join(dir, 'tries.log.waits'), 'utf8').split('\n').filter(Boolean).map(Number).reduce((a, b) => a + b, 0);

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
 * @param {{ entry: string, dir: string }} p @param {{ platform: string, code: string, refuse: number | 'always', finalOnly?: boolean, freeze?: boolean, during?: string, clockBackMs?: number, call?: string, from?: string, cleanUp?: string }} stand
 * @returns {Promise<{ status: number | null, out: string, tries: number, ms: number, stamps: number[] }>}
 */
function run(p, stand) {
  const log = path.join(p.dir, 'tries.log');
  const env = { ...process.env, NO_COLOR: '1', STAND_IN: JSON.stringify({ ...stand, log }) };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  const began = Date.now();
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--require', PRELOAD, p.entry], { cwd: ROOT, env, timeout: 30000 });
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
    assert.ok(span <= RENAME_RETRY_CEILING_MS, `not long after the bound (the last wait is cut): ${span} ms`);
    assert.strictEqual(waitedIn(p.dir), RENAME_RETRY_BOUND_MS, 'the waits asked for add up to the bound');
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

test('the logic of the retry (a stand-in, not Windows): the bound reads no clock (the wall clock stepping back one second does not lengthen the wait)', { skip: SKIP }, async () => {
  const p = project();
  try {
    const r = await run(p, { platform: 'win32', code: 'EPERM', refuse: 'always', finalOnly: true, clockBackMs: 1000 });
    assert.notStrictEqual(r.status, 0, r.out);
    const span = r.stamps[r.stamps.length - 1] - r.stamps[0];
    assert.ok(span <= RENAME_RETRY_CEILING_MS, `about the bound on a monotonic clock: ${span} ms`);
    assert.strictEqual(waitedIn(p.dir), RENAME_RETRY_BOUND_MS, 'the waits asked for add up to the bound');
  } finally { fs.rmSync(p.dir, { recursive: true, force: true }); }
});

// The first review's F4: the bound was read on a clock a step's fake timers can stop, and the wait then had no end.
test('the logic of the retry (a stand-in, not Windows): the wait ends after about the bound when performance.now stands still', { skip: SKIP }, async () => {
  const p = project();
  try {
    const r = await run(p, { platform: 'win32', code: 'EPERM', refuse: 'always', finalOnly: true, freeze: true });
    assert.match(r.out, /error\[manifest-placing-failed\]/, r.out);
    const span = r.stamps[r.stamps.length - 1] - r.stamps[0];
    assert.ok(span >= RENAME_RETRY_BOUND_MS - 50 && span <= RENAME_RETRY_CEILING_MS, `about the bound: ${span} ms`);
    assert.strictEqual(waitedIn(p.dir), RENAME_RETRY_BOUND_MS, 'the waits asked for add up to the bound');
  } finally { fs.rmSync(p.dir, { recursive: true, force: true }); }
});

// D172, D173: a second run that begins placing during the wait leaves the waiting run's young short-lived file alone,
// so both runs end green, every time (the deterministic form of the overlap of two runs; until unit 32 the first run
// ended red with ENOENT).
for (const [where, finalOnly] of /** @type {const} */ ([['the pending file', false], ['the manifest', true]])) {
  test(`the logic of the retry (a stand-in, not Windows): a second run that begins placing during the wait for ${where} leaves the first run's transient file, and both runs end green`, { skip: SKIP }, async () => {
    const p = project();
    try {
      const r = await run(p, { platform: 'win32', code: 'EPERM', refuse: 1, finalOnly, during: p.entry });
      assert.strictEqual(r.status, 0, r.out);
      assert.strictEqual(fs.readFileSync(p.m, 'utf8'), EXPECTED, r.out);
      assert.strictEqual(r.tries, finalOnly ? 2 : 3, 'the refused try, then the allowed ones');
      assert.deepStrictEqual(listing(p.dir), CLEAN);
    } finally { fs.rmSync(p.dir, { recursive: true, force: true }); }
  });
}

// --- D173: the other calls on a shared file -------------------------------------------------------
// Each is refused from the start, or from the placing at the end of the process (`from: 'exit'`), in a child run.
const WAITS = (/** @type {string} */ dir) => (fs.existsSync(path.join(dir, 'tries.log.waits'))
  ? fs.readFileSync(path.join(dir, 'tries.log.waits'), 'utf8').split('\n').filter(Boolean).map(Number) : []);
const PLACED_PENDING = ['features', 'run-manifest.ndjson', 'run-manifest.ndjson.pending', 'run.entry.js'];
// The whole text, the reason between its two halves (the words the sibling runner prints too; test/refusal-frame.test.js holds them as one string).
// D194: the reason inside the line says which call failed, and on which file (the pending file as asked for).
const notRemoved = (/** @type {'remove' | 'look at'} */ call) => new RegExp('error\\[manifest-placing-failed\\]: the manifest was placed, and its pending file could not be removed: '
  + `cannot ${call} \\S*run-manifest\\.ndjson\\.pending: Error: E[A-Z]+: stand-in.*\\. The run is red\\. Remove that file, make sure this process can remove files in its folder, and run again\\.`);
const NOT_REMOVED = notRemoved('remove');
const CALLS = /** @type {const} */ ([
  ['the removal of the pending file', 'unlink', 'exit'],
  ['the lstat of the pending file', 'lstat', undefined],
  ['the open of the pending file', 'open', 'exit'],
  ['the lstat of the manifest\'s real place', 'lstat-real', undefined],
]);

for (const [what, call, from] of CALLS) {
  for (const code of ['EPERM', 'EBUSY', 'EACCES']) {
    test(`D173 (a stand-in, not Windows): on win32 ${what} refused twice with ${code} is tried again, and the run is green with the manifest placed and no pending file`, { skip: SKIP }, async () => {
      const p = project();
      try {
        const r = await run(p, { platform: 'win32', code, refuse: 2, call, from });
        assert.strictEqual(r.status, 0, r.out);
        assert.strictEqual(fs.readFileSync(p.m, 'utf8'), EXPECTED, r.out);
        assert.deepStrictEqual(listing(p.dir).filter((n) => !n.endsWith('.waits')), CLEAN);
        assert.deepStrictEqual(WAITS(p.dir), [10, 20], 'two waits, the second twice the first');
      } finally { fs.rmSync(p.dir, { recursive: true, force: true }); }
    });
  }
  test(`D173 (a stand-in, not Windows): ${what} is tried once where the platform is not win32, or with another code`, { skip: SKIP }, async () => {
    for (const [platform, code] of [['linux', 'EPERM'], ['win32', 'EIO']]) {
      const p = project();
      try {
        const r = await run(p, { platform, code, refuse: 'always', call, from });
        assert.notStrictEqual(r.status, 0, r.out);
        assert.strictEqual(r.tries, 1, `${platform} ${code}: one try\n${r.out}`);
        assert.deepStrictEqual(WAITS(p.dir), []);
      } finally { fs.rmSync(p.dir, { recursive: true, force: true }); }
    }
  });
}

/** Refused every time: red after about the bound. @param {{ call: 'unlink' | 'lstat' | 'open' | 'lstat-real', from?: 'exit' | 'placed' }} stand */
async function alwaysHeld(stand) {
  const p = project();
  const r = await run(p, { platform: 'win32', code: 'EPERM', refuse: 'always', ...stand });
  assert.notStrictEqual(r.status, 0, r.out);
  const span = r.stamps[r.stamps.length - 1] - r.stamps[0];
  assert.ok(span >= RENAME_RETRY_BOUND_MS - 50 && span <= RENAME_RETRY_CEILING_MS, `about the bound: ${span} ms\n${r.out}`);
  assert.strictEqual(waitedIn(p.dir), RENAME_RETRY_BOUND_MS, `the waits asked for add up to the bound\n${r.out}`);
  return { p, r, manifest: fs.readFileSync(p.m, 'utf8'), left: listing(p.dir).filter((n) => !n.endsWith('.waits')) };
}

for (const [what, stand, failed] of /** @type {const} */ ([
  ['the removal of the pending file', { call: 'unlink', from: 'exit' }, 'remove'],
  ['the look at the pending file after the manifest was placed', { call: 'lstat', from: 'placed' }, 'look at'],
])) {
  test(`D173 (a stand-in, not Windows): ${what} refused every time ends red after about the bound, saying that the manifest was placed and the pending file not removed`, { skip: SKIP }, async () => {
    const { p, r, manifest, left } = await alwaysHeld(stand);
    try {
      assert.match(r.out, notRemoved(failed), r.out);
      assert.match(r.out, /The run is red/, r.out);
      assert.doesNotMatch(r.out, /could not be placed/, r.out);
      assert.strictEqual(manifest, EXPECTED, 'the new manifest is in place');
      assert.deepStrictEqual(left, PLACED_PENDING);
    } finally { fs.rmSync(p.dir, { recursive: true, force: true }); }
  });
}

for (const [what, stand] of /** @type {const} */ ([
  ['the lstat of the pending file, at the end of the process,', { call: 'lstat', from: 'exit' }],
  ['the open of the pending file, at the end of the process,', { call: 'open', from: 'exit' }],
])) {
  test(`D173 (a stand-in, not Windows): ${what} refused every time ends red after about the bound as a manifest that could not be placed, the earlier one as it was`, { skip: SKIP }, async () => {
    const { p, r, manifest, left } = await alwaysHeld(stand);
    try {
      assert.match(r.out, /error\[manifest-placing-failed\]: the manifest could not be placed when the process ended: Error: EPERM/, r.out);
      assert.strictEqual(manifest, SEED);
      assert.deepStrictEqual(left, PLACED_PENDING);
    } finally { fs.rmSync(p.dir, { recursive: true, force: true }); }
  });
}

test('D173 (a stand-in, not Windows): the lstat of the manifest\'s real place refused every time ends red after about the bound, the earlier manifest as it was', { skip: SKIP }, async () => {
  const { p, r, manifest } = await alwaysHeld({ call: 'lstat-real' });
  try {
    assert.match(r.out, /EPERM/, r.out);
    assert.strictEqual(manifest, SEED);
  } finally { fs.rmSync(p.dir, { recursive: true, force: true }); }
});

// Gate question 5: the look at a linked manifest's real place is three more calls, and each of them is part of that look.
// `there`: whether the file the link leads to exists (a dangling link is followed by the last two calls).
const LINK_SKIP = SKIP || (process.platform === 'win32' && 'a symbolic link needs a right Windows does not give by default');
const LINK_CALLS = /** @type {const} */ ([
  ['the realpath of a linked manifest', 'realpath', true],
  ['the read of a link whose target is not there yet', 'readlink', false],
  ['the realpath of the folder of such a link', 'realpath-folder', false],
]);

/** The project with its manifest a link to target/real.ndjson. @param {boolean} there */
function linkedProject(there) {
  const p = project();
  const target = path.join(p.dir, 'target', 'real.ndjson');
  fs.mkdirSync(path.dirname(target));
  fs.rmSync(p.m);
  if (there) fs.writeFileSync(target, SEED);
  fs.symlinkSync(path.join('target', 'real.ndjson'), p.m);
  return { ...p, target };
}

for (const [what, call, there] of LINK_CALLS) {
  for (const code of ['EPERM', 'EBUSY', 'EACCES']) {
    test(`D173 (a stand-in, not Windows): on win32 ${what} refused twice with ${code} is tried again, and the run is green with the manifest placed where the link leads`, { skip: LINK_SKIP }, async () => {
      const p = linkedProject(there);
      try {
        const r = await run(p, { platform: 'win32', code, refuse: 2, call });
        assert.strictEqual(r.status, 0, r.out);
        assert.strictEqual(fs.readFileSync(p.target, 'utf8'), EXPECTED, r.out);
        assert.ok(fs.lstatSync(p.m).isSymbolicLink(), 'the link is kept');
        assert.deepStrictEqual(fs.readdirSync(path.dirname(p.target)), ['real.ndjson'], 'nothing is left beside the target');
        assert.deepStrictEqual(WAITS(p.dir), [10, 20], 'two waits, the second twice the first');
      } finally { fs.rmSync(p.dir, { recursive: true, force: true }); }
    });
  }
  test(`D173 (a stand-in, not Windows): ${what} is tried once where the platform is not win32, or with another code`, { skip: LINK_SKIP }, async () => {
    for (const [platform, code] of [['linux', 'EPERM'], ['win32', 'EIO']]) {
      const p = linkedProject(there);
      try {
        const r = await run(p, { platform, code, refuse: 'always', call });
        assert.notStrictEqual(r.status, 0, r.out);
        assert.strictEqual(r.tries, 1, `${platform} ${code}: one try\n${r.out}`);
        assert.deepStrictEqual(WAITS(p.dir), []);
      } finally { fs.rmSync(p.dir, { recursive: true, force: true }); }
    }
  });
  test(`D173 (a stand-in, not Windows): ${what} refused every time ends red after about the bound with that call's own error, and nothing is placed`, { skip: LINK_SKIP }, async () => {
    const p = linkedProject(there);
    try {
      const r = await run(p, { platform: 'win32', code: 'EPERM', refuse: 'always', call });
      assert.notStrictEqual(r.status, 0, r.out);
      const span = r.stamps[r.stamps.length - 1] - r.stamps[0];
      assert.ok(span >= RENAME_RETRY_BOUND_MS - 50 && span <= RENAME_RETRY_CEILING_MS, `about the bound: ${span} ms\n${r.out}`);
      assert.strictEqual(waitedIn(p.dir), RENAME_RETRY_BOUND_MS, `the waits asked for add up to the bound\n${r.out}`);
      assert.match(r.out, new RegExp(`EPERM: stand-in refusal #${r.tries}, ${call} `), r.out);
      assert.deepStrictEqual(fs.readdirSync(path.dirname(p.target)), there ? ['real.ndjson'] : []);
      if (there) assert.strictEqual(fs.readFileSync(p.target, 'utf8'), SEED, 'the earlier manifest is as it was');
    } finally { fs.rmSync(p.dir, { recursive: true, force: true }); }
  });
}

test('D173: where the runner places while the run is live (a direct call), a removal that fails after the placing throws the same line', () => {
  fs.mkdirSync(OUT, { recursive: true });
  const dir = fs.mkdtempSync(path.join(OUT, 'direct-'));
  try {
    const m = path.join(dir, 'run-manifest.ndjson');
    const unlink = fs.unlinkSync;
    fs.unlinkSync = /** @type {any} */ ((/** @type {any} */ f) => {
      if (String(f) === `${m}.pending`) throw Object.assign(new Error('EACCES: stand-in'), { code: 'EACCES' });
      return unlink(f);
    });
    try {
      assert.throws(() => manifestFiles.placeManifest(m, EXPECTED, () => {}), (/** @type {Error} */ e) => NOT_REMOVED.test(e.message) && /Error: EACCES: stand-in/.test(e.message));
    } finally { fs.unlinkSync = unlink; }
    assert.strictEqual(fs.readFileSync(m, 'utf8'), EXPECTED);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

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

// Gate question 13 (D173: "its last error is raised: for a rename ... the placing fails as before, loudly"): the clean-up of the
// short-lived file after a rename that failed is no reason of its own; a file that stays is cleared by a later run (D172).
for (const [where, stand] of /** @type {const} */ ([
  ['onto the manifest, on win32 and refused every time', { platform: 'win32', code: 'EPERM', finalOnly: true }],
  ['onto the pending file, on another platform', { platform: 'linux', code: 'EACCES' }],
])) {
  test(`D173 (a stand-in, not Windows): when a rename (${where}) and then the removal of the short-lived file both fail, the rename's error is the one printed, and a later run clears the file`, { skip: SKIP }, async () => {
    const p = project();
    try {
      const r = await run(p, { ...stand, refuse: 'always', cleanUp: 'EBUSY' });
      assert.notStrictEqual(r.status, 0, r.out);
      assert.match(r.out, new RegExp(`Error: ${stand.code}: stand-in refusal #${r.tries}, rename `), r.out);
      assert.doesNotMatch(r.out, /the clean-up is refused/, r.out);
      if ('finalOnly' in stand) assert.match(r.out, /error\[manifest-placing-failed\]: the manifest could not be placed when the process ended: Error: EPERM: stand-in/, r.out);
      assert.strictEqual(fs.readFileSync(p.m, 'utf8'), SEED);
      const young = fs.readdirSync(p.dir).filter((n) => /\.pending\.[0-9a-f-]{36}$/.test(n));
      assert.strictEqual(young.length, 1, `the short-lived file stays: ${fs.readdirSync(p.dir)}`);
      const old = new Date(Date.now() - 3600000);
      fs.utimesSync(path.join(p.dir, young[0]), old, old);
      const later = await run(p, { platform: 'linux', code: 'EPERM', refuse: 0 });
      assert.strictEqual(later.status, 0, later.out);
      assert.strictEqual(fs.readFileSync(p.m, 'utf8'), EXPECTED, later.out);
      assert.deepStrictEqual(listing(p.dir), CLEAN);
    } finally { fs.rmSync(p.dir, { recursive: true, force: true }); }
  });
}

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
    assert.ok(ms >= RENAME_RETRY_BOUND_MS - 50 && ms <= RENAME_RETRY_CEILING_MS, `about the bound: ${ms} ms`);
    assert.ok(!fs.existsSync(file));
    const began2 = performance.now();
    const seen2 = { tries: 0 };
    assert.throws(() => withStandIn({ platform: 'linux', code: 'EPERM', refuse: 'always' }, seen2, () => writeRunRecord(file, {})), { code: 'EPERM' });
    assert.ok(performance.now() - began2 < 500, 'at once');
    assert.strictEqual(seen2.tries, 1, 'one try');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// --- D173: the same line through the Bun check, and the vitest reporter ----------------------------
for (const linked of [false, true]) {
  const what = linked ? ', and names a linked manifest as it was asked for (D194)' : '';
  test(`D173 (a stand-in): the Bun check, when its removal of the pending file fails after the placing, says that the manifest was placed and ends red${what}`,
    { skip: SKIP || (linked && process.platform === 'win32' && 'a symbolic link needs a right Windows does not give by default') }, () => {
  // A folder of the system's temporary one: Bun finds its test file by name.
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'gnt-rr-')));
  try {
    const p = project();
    try {
      fs.cpSync(path.join(p.dir, 'features'), path.join(dir, 'features'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'counter.test.js'), fs.readFileSync(p.entry, 'utf8'));
    } finally { fs.rmSync(p.dir, { recursive: true, force: true }); }
    const m = path.join(dir, 'run-manifest.ndjson');
    fs.writeFileSync(m, SEED);
    // The file the link leads to, beside which the pending file stands.
    const real = linked ? path.join(dir, 'target', 'run-manifest.ndjson') : m;
    if (linked) {
      fs.mkdirSync(path.dirname(real));
      fs.renameSync(m, real);
      fs.symlinkSync(path.join('target', 'run-manifest.ndjson'), m);
    }
    const env = { ...process.env, NO_COLOR: '1', STAND_IN: JSON.stringify({ platform: 'linux', code: 'EACCES', refuse: 'always', call: 'unlink', log: path.join(dir, 'tries.log') }) };
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync('bun', ['--preload', PRELOAD, path.join(ROOT, 'bun-check.js')], { cwd: dir, env, encoding: 'utf8', timeout: 60000 });
    const out = `${r.stdout}\n${r.stderr}`;
    if (r.error) throw r.error;
    assert.strictEqual(r.status, 1, out);
    assert.match(out, NOT_REMOVED, out);
    assert.match(out, /gherkin-node-test: run-manifest\.ndjson: error\[/, out);
    // D194: the reason names the pending file where it stands, beside the file a link leads to.
    const stands = linked ? /: cannot remove target\/run-manifest\.ndjson\.pending: / : /: cannot remove run-manifest\.ndjson\.pending: /;
    assert.match(out, stands, out);
    assert.doesNotMatch(out, /could not be placed/, out);
    assert.strictEqual(fs.readFileSync(m, 'utf8'), EXPECTED, out);
    assert.ok(fs.existsSync(`${real}.pending`));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
}

// D194 (unit 35), in place of the second read's 6.1: the line's place is a linked manifest as it was asked for; the reason
// names the pending file where it stands, which is the folder to look in.
test('D194 (a stand-in): for a linked manifest the line of a pending file not removed names the path asked for, and its reason the pending file where it stands', { skip: SKIP || (process.platform === 'win32' && 'a symbolic link needs a right Windows does not give by default') }, async () => {
  const p = project();
  try {
    fs.mkdirSync(path.join(p.dir, 'target'));
    fs.renameSync(p.m, path.join(p.dir, 'target', 'run-manifest.ndjson'));
    fs.symlinkSync(path.join('target', 'run-manifest.ndjson'), p.m);
    const r = await run(p, { platform: 'linux', code: 'EACCES', refuse: 'always', call: 'unlink' });
    assert.strictEqual(r.status, 1, r.out);
    assert.match(r.out, /gherkin-node-test: (?![^\n]*target\/run-manifest\.ndjson: error)\S*run-manifest\.ndjson: error\[manifest-placing-failed\]: the manifest was placed, /, r.out);
    assert.match(r.out, /cannot remove \S*target\/run-manifest\.ndjson\.pending: Error: EACCES: stand-in[^\n]*target[\\/]run-manifest\.ndjson\.pending/, r.out);
    assert.ok(fs.existsSync(path.join(p.dir, 'target', 'run-manifest.ndjson.pending')), r.out);
  } finally { fs.rmSync(p.dir, { recursive: true, force: true }); }
});

/**
 * The reporter's placing at the end of the run, in this process, over one manifest that waits, with
 * `fs.unlinkSync` of the pending file refused `refuse` times. `late` makes the run one that learned
 * of a failure after its judgement (the manifest is withheld and the pending file removed). A second manifest,
 * whose pending file nothing holds, waits after the first.
 * @param {{ late: boolean, platform: string, refuse: number, asked?: string }} stand `asked`: the first manifest's path as
 *   its claim holds it, where that is not the real one (a link)
 */
async function reporterEnd(stand) {
  const { default: Reporter } = await import('../vitest-reporter.mjs');
  fs.mkdirSync(OUT, { recursive: true });
  const dir = fs.mkdtempSync(path.join(OUT, 'reporter-'));
  const m = path.join(dir, 'run-manifest.ndjson');
  fs.writeFileSync(m, SEED);
  const runId = require('node:crypto').randomUUID();
  manifestFiles.writePending(m, EXPECTED, runId, () => {});
  const next = path.join(dir, 'next-manifest.ndjson');
  fs.writeFileSync(next, SEED);
  manifestFiles.writePending(next, EXPECTED, runId, () => {});
  const r = /** @type {any} */ (new Reporter());
  r.waiting = [{ m, asked: stand.asked ? path.join(dir, stand.asked) : m, text: EXPECTED, runId }, { m: next, asked: next, text: EXPECTED, runId }];
  r.endState = { errors: stand.late ? -1 : 0, exitCode: process.exitCode, claims: [] };
  const { unlinkSync } = fs;
  const { error } = console;
  const code = process.exitCode;
  const platform = /** @type {PropertyDescriptor} */ (Object.getOwnPropertyDescriptor(process, 'platform'));
  let tries = 0;
  /** @type {string[]} */
  const printed = [];
  Object.defineProperty(process, 'platform', { value: stand.platform, configurable: true });
  fs.unlinkSync = /** @type {any} */ ((/** @type {any} */ f) => {
    if (String(f) !== `${m}.pending`) return unlinkSync(f);
    tries += 1;
    if (tries <= stand.refuse) throw Object.assign(new Error('EPERM: stand-in'), { code: 'EPERM' });
    return unlinkSync(f);
  });
  console.error = (...a) => { printed.push(a.join(' ')); };
  try {
    r.placeAtRunEnd();
    return { printed: printed.join('\n'), tries, exit: process.exitCode, pending: fs.existsSync(`${m}.pending`), manifest: fs.readFileSync(m, 'utf8'),
      next: { pending: fs.existsSync(`${next}.pending`), manifest: fs.readFileSync(next, 'utf8') } };
  } finally {
    process.exitCode = code ?? 0; // Bun does not take undefined back
    console.error = error;
    fs.unlinkSync = unlinkSync;
    Object.defineProperty(process, 'platform', platform);
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
const REPORTER_SKIP = isDeno ? 'the reporter runs in vitest\'s Node process' : false;

test('D194 (a stand-in): the vitest reporter names a linked manifest as it was asked for, and its pending file that cannot be removed where it stands', { skip: REPORTER_SKIP }, async () => {
  const r = await reporterEnd({ late: false, platform: 'linux', refuse: 9, asked: 'link.ndjson' });
  assert.match(r.printed, /link\.ndjson: error\[manifest-placing-failed\]: [^\n]*: cannot remove \S*run-manifest\.ndjson\.pending: Error: EPERM/, r.printed);
});

test('D173 (a stand-in): the vitest reporter, when its removal of the pending file fails after the placing, says that the manifest was placed and ends red', { skip: REPORTER_SKIP }, async () => {
  const r = await reporterEnd({ late: false, platform: 'linux', refuse: 9 });
  assert.match(r.printed, NOT_REMOVED, r.printed);
  assert.doesNotMatch(r.printed, /cannot write|could not be placed/);
  assert.strictEqual(r.exit, 1);
  assert.strictEqual(r.manifest, EXPECTED);
  assert.ok(r.pending);
  assert.deepStrictEqual(r.next, { pending: false, manifest: EXPECTED }, 'the manifest that waited after it is placed');
});

test('D173 (a stand-in, not Windows): the vitest reporter\'s removal of a withheld run\'s own pending file is tried again on win32', { skip: REPORTER_SKIP }, async () => {
  const r = await reporterEnd({ late: true, platform: 'win32', refuse: 2 });
  assert.strictEqual(r.tries, 3, r.printed);
  assert.ok(!r.pending);
  assert.strictEqual(r.manifest, SEED);
});

// Gate question 14 (D134, D28): a withheld run says why although its pending file cannot be removed, and the next one that waits is
// handled. A real vitest process, with a folder it may not write, is in test/vitest-places-at-run-end.test.js.
for (const platform of ['linux', 'win32']) {
  test(`D28, D134 (a stand-in, not Windows): on ${platform} the vitest reporter names a withheld manifest whose pending file cannot be removed, and removes the next one's`, { skip: REPORTER_SKIP }, async () => {
    const r = await reporterEnd({ late: true, platform, refuse: Infinity });
    const lines = r.printed.split('\n');
    assert.strictEqual(lines.length, 2, `one line for each manifest:\n${r.printed}`);
    assert.match(lines[0], /error\[failure-outside-step\]: .*run-manifest\.ndjson was withheld/, r.printed);
    assert.match(lines[1], /error\[failure-outside-step\]: .*next-manifest\.ndjson was withheld/, r.printed);
    assert.strictEqual(r.exit, 1);
    assert.strictEqual(r.manifest, SEED);
    assert.ok(r.pending, 'the file that cannot be removed stays');
    assert.deepStrictEqual(r.next, { pending: false, manifest: SEED });
    if (platform === 'linux') assert.strictEqual(r.tries, 1);
    else assert.ok(r.tries > 3 && r.tries <= 15, `tried again: ${r.tries}`);
  });
}
