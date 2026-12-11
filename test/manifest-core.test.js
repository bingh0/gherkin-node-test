// @ts-check
'use strict';
// test/manifest-core.test.js -- the manifest core of 0.13.0 (unit 7): D21 (no
// run deletes a manifest; a refused run leaves the older one as it is), D62
// (written beside and moved in, whole), D132 (the pending file: its name, its
// mark, its run id and SHA-256, what a later run clears and what it never
// touches) and the full-run rule behind D134 (a run places only when every
// outcome AND every check of the call was observed).
//
// In-process through bindRunner with a stub test fn, as test/manifest.test.js
// does, so every runtime runs them; the proofs that need a real process (two
// runs at once, a refusal a step catches) spawn `node --test`. Everything is
// written under fixtures/.manifest-out (gitignored), which the Deno lane may
// write, and removed afterwards.
// Unit 9b (D151): on Node and Deno a manifest is placed when the process ends,
// so a test that reads what a stub run placed runs that run in a process of
// its own (ChildRun of test/steps/world.js) and reads after it ended.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const { bindRunner, refusalFrame, manifestFiles } = require('../index');
const { ChildRun } = require('./steps/world');
const { NODE_TEST } = require('../fixtures/child-env');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'fixtures', '.manifest-out', 'core');
const RED = path.join(ROOT, 'fixtures', 'features', 'manifestfail');
const isBun = !!process.versions.bun;
const isDeno = !!(/** @type {any} */ (globalThis).Deno?.version?.deno);
// Creating a symbolic link on Windows needs a privilege a CI user may lack (EPERM): the rows that make one are held there (D93, unit 15; no Windows host to judge them).
const NO_SYMLINKS = process.platform === 'win32' ? 'symbolic links need a privilege on Windows (not judged here: no Windows host)' : false;
const SEED = '{"run-manifest":1}\n{"file":"seed.feature","title":"already here","status":"passed"}\n';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** A fresh folder for one test. @returns {string} */
function scratch() {
  fs.mkdirSync(OUT, { recursive: true });
  return fs.mkdtempSync(path.join(OUT, 'run-'));
}

function stubTest() {
  /** @type {{ title: string, fn: () => any }[]} */
  const bodies = [];
  const t = /** @type {any} */ ((/** @type {string} */ title, /** @type {() => any} */ fn) => { bodies.push({ title, fn }); });
  t.skip = () => {};
  t.todo = () => {};
  return { t, bodies };
}

/** @param {{ title: string, fn: () => any }[]} bodies */
async function execute(bodies) {
  const failures = [];
  for (const b of bodies) {
    try { await b.fn(); } catch (e) { failures.push({ title: b.title, error: e }); }
  }
  return failures;
}

const redDefiners = {
  red: (/** @type {any} */ reg) => {
    reg.define('a failing step', () => { throw new Error('red'); });
    reg.define('a passing step', () => {});
  },
};
const RED_TEXT = '{"run-manifest":1}\n'
  + '{"file":"../../../features/manifestfail/red.feature","title":"fails","status":"failed"}\n'
  + '{"file":"../../../features/manifestfail/red.feature","title":"passes","status":"passed"}\n';

/** The project's folder as a reader sees it: every name, sorted. @param {string} dir */
const listing = (dir) => fs.readdirSync(dir).sort();

test('D62: the manifest is written beside its place and moved in: a hard link to the older file keeps the older bytes', () => {
  const dir = scratch();
  try {
    const m = path.join(dir, 'run-manifest.ndjson');
    fs.writeFileSync(m, SEED);
    // A write straight into the place (truncate, then write) changes what
    // every name of the old file reads; a rename leaves the old file whole.
    fs.linkSync(m, path.join(dir, 'older.link'));
    const res = new ChildRun().registerDir(RED, 'red', { manifest: m }).run();
    assert.deepStrictEqual(res.failures.map((f) => f.title), ['Red :: fails']);
    assert.strictEqual(fs.readFileSync(m, 'utf8'), RED_TEXT);
    assert.strictEqual(fs.readFileSync(path.join(dir, 'older.link'), 'utf8'), SEED, 'the older file was not written over');
    assert.deepStrictEqual(listing(dir), ['older.link', 'run-manifest.ndjson'], 'no pending file and no transient file is left');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('D132: the pending text is the mark line (run id, SHA-256 of the rows), then the manifest\'s bytes', () => {
  const id = crypto.randomUUID();
  const text = '{"run-manifest":1}\n{"file":"a.feature","title":"t","status":"passed"}\n';
  const rows = '{"file":"a.feature","title":"t","status":"passed"}\n';
  const sha = crypto.createHash('sha256').update(rows, 'utf8').digest('hex');
  assert.strictEqual(manifestFiles.pendingText(text, id), `{"run-manifest-pending":1,"run":"${id}","sha256":"${sha}"}\n${text}`);
  const empty = crypto.createHash('sha256').update('', 'utf8').digest('hex');
  assert.strictEqual(manifestFiles.pendingText('{"run-manifest":1}\n', id), `{"run-manifest-pending":1,"run":"${id}","sha256":"${empty}"}\n{"run-manifest":1}\n`);
  assert.strictEqual(manifestFiles.pendingPath(path.join('features', 'run-manifest.ndjson')), path.resolve('features', 'run-manifest.ndjson.pending'));
});

test('D132: the pending file is written before the manifest is moved in, and stays as the record when the move fails', () => {
  const dir = scratch();
  try {
    // The real place is a folder that is not empty: the last rename fails.
    const m = path.join(dir, 'run-manifest.ndjson');
    fs.mkdirSync(m);
    fs.writeFileSync(path.join(m, 'keep'), 'x');
    const text = '{"run-manifest":1}\n{"file":"a.feature","title":"t","status":"passed"}\n';
    assert.throws(() => manifestFiles.placeManifest(m, text));
    const pending = fs.readFileSync(`${m}.pending`, 'utf8');
    const [mark, ...rest] = pending.split('\n');
    const parsed = JSON.parse(mark);
    assert.deepStrictEqual(Object.keys(parsed), ['run-manifest-pending', 'run', 'sha256']);
    assert.strictEqual(parsed['run-manifest-pending'], 1);
    assert.match(parsed.run, UUID);
    assert.strictEqual(rest.join('\n'), text);
    assert.deepStrictEqual(listing(dir), ['run-manifest.ndjson', 'run-manifest.ndjson.pending'], 'the transient file is removed');
    assert.strictEqual(fs.readFileSync(path.join(m, 'keep'), 'utf8'), 'x');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('D132: a later run replaces the pending file an earlier run left, clears its own leftovers, and touches nothing else', async () => {
  const dir = scratch();
  try {
    const m = path.join(dir, 'run-manifest.ndjson');
    const earlier = crypto.randomUUID();
    const leftovers = {
      // what an earlier run killed in the placing sequence leaves
      'run-manifest.ndjson.pending': manifestFiles.pendingText(SEED, earlier),
      [`run-manifest.ndjson.pending.${earlier}`]: SEED,
      [`run-manifest.ndjson.pending.${crypto.randomUUID()}`]: manifestFiles.pendingText(SEED, earlier),
      [`run-manifest.ndjson.pending.${crypto.randomUUID()}`]: '',
      [`run-manifest.ndjson.pending.${crypto.randomUUID()}`]: '{"run-mani',
    };
    const own = {
      'scratch.tmp': 'the project\'s own file\n',
      [`run-manifest.ndjson.pending.${crypto.randomUUID()}`]: 'not the runner\'s\n',
      'run-manifest.ndjson.pending.not-a-run-id': SEED,
      'other.ndjson.pending': manifestFiles.pendingText(SEED, earlier),
    };
    for (const [name, text] of Object.entries({ ...leftovers, ...own })) fs.writeFileSync(path.join(dir, name), text);
    new ChildRun().registerDir(RED, 'red', { manifest: m }).run();
    assert.strictEqual(fs.readFileSync(m, 'utf8'), RED_TEXT);
    assert.deepStrictEqual(listing(dir), [...Object.keys(own), 'run-manifest.ndjson'].sort());
    for (const [name, text] of Object.entries(own)) assert.strictEqual(fs.readFileSync(path.join(dir, name), 'utf8'), text, name);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

/** @param {string} dir @param {string} m */
async function refusedForeign(dir, m) {
  const { t, bodies } = stubTest();
  /** @type {any} */
  let raised = null;
  try { bindRunner(t).runFeatures(RED, redDefiners, { manifest: m }); } catch (e) { raised = e; }
  assert.ok(raised, 'the call is refused at load');
  // The runner's own failing test shows the refusal (and so marks it shown).
  assert.deepStrictEqual(bodies.map((b) => b.title), ['refused: foreign-pending-file']);
  await assert.rejects(async () => bodies[0].fn(), (e) => e === raised);
  return /** @type {Error} */ (raised).message;
}

test('D132: a file under the pending name without the runner\'s mark is refused at load and never touched', async () => {
  const dir = scratch();
  try {
    const m = path.join(dir, 'run-manifest.ndjson');
    fs.writeFileSync(m, SEED);
    const foreign = 'a file of the project\'s own\n';
    fs.writeFileSync(`${m}.pending`, foreign);
    const message = await refusedForeign(dir, m);
    const rel = path.relative(process.cwd(), `${m}.pending`).split(path.sep).join('/');
    assert.strictEqual(message, `${rel}: error[foreign-pending-file]: this file has the name of the manifest's pending file `
      + 'and does not carry the runner\'s mark, so the runner does not touch it and writes no manifest. Move or remove it.');
    assert.strictEqual(fs.readFileSync(`${m}.pending`, 'utf8'), foreign);
    assert.strictEqual(fs.readFileSync(m, 'utf8'), SEED);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('D132: a folder under the pending name is not the runner\'s either', async () => {
  const dir = scratch();
  try {
    const m = path.join(dir, 'run-manifest.ndjson');
    fs.mkdirSync(`${m}.pending`);
    assert.match(await refusedForeign(dir, m), /error\[foreign-pending-file\]/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// Second read of unit 15: this half was an early return inside the test above, which reported a pass for a part that
// did not run on Deno and on Windows. It is a test of its own, held by a skip that names the reason.
// Deno's test permissions cannot grant a symlink to a path-scoped run.
test('D132: a link under the pending name is not the runner\'s either', { skip: isDeno ? 'symlinks cannot be granted to a path-scoped Deno run' : NO_SYMLINKS }, async () => {
  const dir = scratch();
  try {
    const m = path.join(dir, 'run-manifest.ndjson');
    const target = path.join(dir, 'target');
    fs.writeFileSync(target, manifestFiles.pendingText(SEED, crypto.randomUUID()));
    fs.symlinkSync(target, `${m}.pending`);
    assert.match(await refusedForeign(dir, m), /error\[foreign-pending-file\]/);
    assert.ok(fs.lstatSync(`${m}.pending`).isSymbolicLink());
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('D134: a run places nothing until every check of the call has run, as well as every scenario', () => {
  const dir = scratch();
  try {
    const m = path.join(dir, 'run-manifest.ndjson');
    fs.writeFileSync(m, SEED);
    const scenarios = { match: '^Red :: ', notMatch: 'step definitions' };
    // One child runs the scenarios only (a name filter); another runs them, then the checks.
    const first = new ChildRun().registerDir(RED, 'red', { manifest: m }).run([scenarios]);
    assert.strictEqual(first.actions[0].failures.length, 1, first.out);
    assert.strictEqual(fs.readFileSync(m, 'utf8'), SEED, 'a run whose checks did not run (a name filter) is not a full run');
    assert.deepStrictEqual(listing(dir), ['run-manifest.ndjson'], 'and it wrote no pending file');
    new ChildRun().registerDir(RED, 'red', { manifest: m }).run([scenarios, { notMatch: '^Red :: (fails|passes)$' }]);
    assert.strictEqual(fs.readFileSync(m, 'utf8'), RED_TEXT, 'once the checks have run, the run is full');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('D134: the call\'s additive checks (an unused definition, a duplicate title, @only) are checks too: a filter that reaches only the others places nothing', () => {
  const dir = scratch();
  try {
    const m = path.join(dir, 'run-manifest.ndjson');
    fs.writeFileSync(m, SEED);
    fs.mkdirSync(path.join(dir, 'features'));
    fs.writeFileSync(path.join(dir, 'features', 'a.feature'), 'Feature: A\n  @skip\n  Scenario: skipped case\n    Given a step\n');
    const call = () => new ChildRun().registerDir(path.join(dir, 'features'), 'unused', { manifest: m });
    // The name filter of `node --test --test-name-pattern 'step (definers|definitions)'`.
    const filter = { match: 'step (definers|definitions)' };
    const unused = { match: 'every definition has a consumer$' };
    const first = call().run([filter]);
    assert.strictEqual(first.calls[0].titles.filter((t) => t.endsWith('every definition has a consumer')).length, 1);
    assert.strictEqual(fs.readFileSync(m, 'utf8'), SEED, 'the unused-definition check did not run: not a full run');
    call().run([filter, unused]);
    assert.strictEqual(fs.readFileSync(m, 'utf8'),
      '{"run-manifest":1}\n{"file":"features/a.feature","title":"skipped case","status":"skipped"}\n',
      'once every check has run, the run is full');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the frame: a name with no subject prints no "could not be found" sentence (unplaced-manifest)', () => {
  const text = refusalFrame.refusalText('unplaced-manifest', null, { path: 'features/run-manifest.ndjson' });
  assert.strictEqual(text, 'error[unplaced-manifest]: the run ended before its manifest features/run-manifest.ndjson was placed. '
    + 'Where a manifest was asked for and none is placed, the run cannot be green. Let the process end by itself after the last scenario.');
});

/**
 * A project of one feature folder and one test file, in the scratch folder.
 * @param {string} dir @param {string} definerBody the counter definer's body
 * @returns {string} the test file's path
 */
function project(dir, definerBody) {
  fs.mkdirSync(path.join(dir, 'features'));
  fs.writeFileSync(path.join(dir, 'features', 'counter.feature'),
    'Feature: counter\n\n  Scenario: the counter is saved\n    Given the counter is 0\n    When I add 2\n    Then the counter is 2\n');
  const entry = path.join(dir, 'run.entry.js');
  fs.writeFileSync(entry, `'use strict';\nconst path = require('node:path');\nconst { runFeatures } = require(${JSON.stringify(path.join(ROOT, 'index.js'))});\n`
    + `runFeatures(path.join(__dirname, 'features'), { counter: (reg) => {\n${definerBody}\n} }, { manifest: path.join(__dirname, 'run-manifest.ndjson') });\n`);
  return entry;
}

/** @param {string} entry @returns {Promise<{ status: number | null, out: string }>} */
function nodeRun(entry) {
  const env = { ...process.env, NO_COLOR: '1' };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  return new Promise((resolve, reject) => {
    const child = spawn('node', [...NODE_TEST, entry], { cwd: ROOT, env });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('error', reject);
    child.on('close', (status) => resolve({ status, out }));
  });
}

const COUNTER = `reg.define(/^the counter is (\\d+)$/, (w, n) => { if (w.count !== undefined && w.count !== Number(n)) throw new Error('count'); w.count = Number(n); });
reg.define(/^I add (\\d+)$/, (w, n) => { w.count += Number(n); });`;

test('D21, unit 4\'s hand-off: a refusal a step raises and catches leaves the run red and the older manifest as it was', { skip: isBun || isDeno ? 'spawns node --test' : false }, async () => {
  const dir = scratch();
  try {
    const m = path.join(dir, 'run-manifest.ndjson');
    fs.writeFileSync(m, SEED);
    const entry = project(dir, `reg.define(/^the counter is (\\d+)$/, (w, n) => { w.count = Number(n); });
reg.define(/^I add (\\d+)$/, (w, n) => { w.count += Number(n); try { reg.define(/^late$/, () => {}); } catch { /* caught on purpose */ } });`);
    const { status, out } = await nodeRun(entry);
    assert.notStrictEqual(status, 0, out);
    assert.match(out, /error\[late-definition\]/, out);
    assert.strictEqual(fs.readFileSync(m, 'utf8'), SEED, out);
    assert.deepStrictEqual(listing(dir), ['features', 'run-manifest.ndjson', 'run.entry.js']);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('two runs of one project at once: the manifest is whole, and neither leaves a pending or transient file', { skip: isBun || isDeno ? 'spawns node --test' : false }, async () => {
  const dir = scratch();
  try {
    const m = path.join(dir, 'run-manifest.ndjson');
    fs.writeFileSync(m, SEED);
    const entry = project(dir, COUNTER);
    const expected = '{"run-manifest":1}\n{"file":"features/counter.feature","title":"the counter is saved","status":"passed"}\n';
    for (let round = 0; round < 3; round += 1) {
      const runs = await Promise.all([nodeRun(entry), nodeRun(entry)]);
      for (const r of runs) assert.strictEqual(r.status, 0, r.out);
      assert.strictEqual(fs.readFileSync(m, 'utf8'), expected);
      assert.deepStrictEqual(listing(dir), ['features', 'run-manifest.ndjson', 'run.entry.js']);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// --- D71, the rows of the two names, as far as they can be proven now --------
// The last step (the release notes' upgrade section) waits for a later unit,
// so the row is held in the register; the steps before it run here with the
// outline's own step code.
for (const [refusal, name] of [
  ['a full run that ends with no manifest in place where one was asked for', 'unplaced-manifest'],
  ["a file under a pending file's name that does not carry the runner's mark", 'foreign-pending-file'],
]) {
  test(`D71, the ${name} row: the steps before the release notes pass with the outline's own step code`, async () => {
    const { parseFeature, StepRegistry, executeSteps } = require('../index');
    const file = path.join(ROOT, 'scope', '0.13', 'features', 'how-a-refusal-arrives.feature');
    const parsed = parseFeature(fs.readFileSync(file, 'utf8'), file);
    const row = parsed.scenarios.find((s) => s.name.startsWith(`A refusal added in 0.13.0 carries its short fixed name: ${refusal} [`));
    assert.ok(row);
    const last = row.steps[row.steps.length - 1];
    assert.strictEqual(last.text, 'a reader of the upgrade section of the release notes finds that same name beside that refusal');
    const reg = new StepRegistry();
    require('./steps/how-a-refusal-arrives.steps')(reg);
    assert.strictEqual(reg.find(last.text), null, 'the release-notes step is not bound');
    const world = await executeSteps([...parsed.background, ...row.steps.slice(0, -1)], reg, /** @type {any} */ ({}));
    assert.ok(world.failures.includes(`error[${name}]: `), world.failures);
  });
}

test('D132: a file without the mark that appears under the pending name during the run is refused at the placing, and never touched', { skip: isBun || isDeno ? 'spawns node --test' : false }, async () => {
  const dir = scratch();
  try {
    const m = path.join(dir, 'run-manifest.ndjson');
    fs.writeFileSync(m, SEED);
    const entry = project(dir, `reg.define(/^the counter is (\\d+)$/, (w, n) => { w.count = Number(n); });
reg.define(/^I add (\\d+)$/, (w, n) => { w.count += Number(n); require('node:fs').writeFileSync(${JSON.stringify(`${m}.pending`)}, 'mine\\n'); });`);
    const { status, out } = await nodeRun(entry);
    assert.notStrictEqual(status, 0, out);
    assert.match(out, /run-manifest\.ndjson\.pending: error\[foreign-pending-file\]: /, out);
    assert.strictEqual(fs.readFileSync(`${m}.pending`, 'utf8'), 'mine\n');
    assert.strictEqual(fs.readFileSync(m, 'utf8'), SEED);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('D132, D148: a test file that catches the foreign-pending-file refusal is still red, on Node and Deno', { skip: isBun || isDeno ? 'spawns node and deno' : false }, () => {
  const { spawnSync } = require('node:child_process');
  for (const runtime of ['node', 'deno']) {
    const dir = scratch();
    try {
      const m = path.join(dir, 'run-manifest.ndjson');
      project(dir, COUNTER);
      fs.writeFileSync(path.join(dir, 'run.entry.js'), `'use strict';\nconst path = require('node:path');\nconst { runFeatures } = require(${JSON.stringify(path.join(ROOT, 'index.js'))});\n`
        + `try { runFeatures(path.join(__dirname, 'features'), { counter: (reg) => {\n${COUNTER}\n} }, { manifest: path.join(__dirname, 'run-manifest.ndjson') }); } catch { /* caught on purpose */ }\n`);
      fs.writeFileSync(`${m}.pending`, 'mine\n');
      const env = { ...process.env, NO_COLOR: '1' };
      delete env.NODE_TEST_CONTEXT;
      delete env.NODE_OPTIONS;
      const args = runtime === 'node' ? [...NODE_TEST, path.join(dir, 'run.entry.js')]
        : ['test', '--no-check', '--allow-read', '--allow-env', `--allow-write=${dir}`, path.join(dir, 'run.entry.js')];
      const r = spawnSync(runtime, args, { cwd: ROOT, encoding: 'utf8', env });
      const out = `${r.stdout}\n${r.stderr}`;
      assert.ok(typeof r.status === 'number' && r.status !== 0, `${runtime}: ${out}`);
      assert.match(out, /run-manifest\.ndjson\.pending: error\[foreign-pending-file\]: /, `${runtime}: ${out}`);
      assert.strictEqual(fs.readFileSync(`${m}.pending`, 'utf8'), 'mine\n');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
});

// --- Fix round after the first review: the choices the review found unpinned
// (its mutants M7, M9, M10 and M16) and the dangling link (its F4). ----------

const TEXT = '{"run-manifest":1}\n{"file":"a.feature","title":"t","status":"passed"}\n';
const noForeign = () => { throw new Error('no foreign file is staged here'); };

test('D132: a placing cut short while it writes the pending file leaves the earlier run\'s record whole', () => {
  const dir = scratch();
  const write = fs.writeFileSync;
  try {
    const m = path.join(dir, 'run-manifest.ndjson');
    fs.writeFileSync(m, SEED);
    const record = manifestFiles.pendingText(SEED, crypto.randomUUID());
    fs.writeFileSync(`${m}.pending`, record);
    // The first write under the pending name stops halfway, as a full disk or a
    // kill would stop it: only the transient file may hold the half.
    /** @type {any} */ (fs).writeFileSync = function (/** @type {any[]} */ ...a) {
      if (String(a[0]).startsWith(`${m}.pending`)) {
        write.call(fs, a[0], String(a[1]).slice(0, String(a[1]).length >> 1), a[2]);
        throw Object.assign(new Error('cut short'), { code: 'EIO' });
      }
      return write.apply(fs, /** @type {any} */ (a));
    };
    assert.throws(() => manifestFiles.placeManifest(m, TEXT, noForeign), /cut short/);
    fs.writeFileSync = write;
    assert.strictEqual(fs.readFileSync(`${m}.pending`, 'utf8'), record, 'the earlier record is whole');
    assert.strictEqual(fs.readFileSync(m, 'utf8'), SEED);
    assert.deepStrictEqual(listing(dir), ['run-manifest.ndjson', 'run-manifest.ndjson.pending']);
  } finally {
    fs.writeFileSync = write;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('D132: a run that moves its manifest in removes only a pending file that carries its own run id', () => {
  const dir = scratch();
  try {
    const m = path.join(dir, 'run-manifest.ndjson');
    const a = crypto.randomUUID();
    const b = crypto.randomUUID();
    // Run a wrote its pending file; run b, placing at the same time, moves its
    // own manifest in: run a's pending file stays, for run a to remove.
    manifestFiles.writePending(m, SEED, a, noForeign);
    manifestFiles.placeFromPending(m, TEXT, b);
    assert.deepStrictEqual(manifestFiles.pendingState(m), { run: a });
    assert.strictEqual(fs.readFileSync(`${m}.pending`, 'utf8'), manifestFiles.pendingText(SEED, a));
    assert.strictEqual(fs.readFileSync(m, 'utf8'), TEXT);
    manifestFiles.placeFromPending(m, SEED, a);
    assert.deepStrictEqual(listing(dir), ['run-manifest.ndjson']);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

/**
 * A manifest path that is a link to tgt/real.ndjson, beside a folder tgt.
 * @param {boolean} live whether the target exists @returns {{ dir: string, link: string, target: string }}
 */
function linkedManifest(live) {
  const dir = scratch();
  fs.mkdirSync(path.join(dir, 'tgt'));
  const target = path.join(dir, 'tgt', 'real.ndjson');
  if (live) fs.writeFileSync(target, SEED);
  const link = path.join(dir, 'run-manifest.ndjson');
  fs.symlinkSync(path.join('tgt', 'real.ndjson'), link);
  return { dir, link, target };
}

// Deno's test permissions cannot grant a symlink to a path-scoped run.
test('a manifest path that is a symbolic link is placed at the link\'s target, and the link is kept', { skip: isDeno ? 'symlinks on Deno' : NO_SYMLINKS }, () => {
  const { dir, link, target } = linkedManifest(true);
  try {
    manifestFiles.placeManifest(link, TEXT, noForeign);
    assert.ok(fs.lstatSync(link).isSymbolicLink(), 'the link is kept');
    assert.strictEqual(fs.readFileSync(target, 'utf8'), TEXT);
    assert.deepStrictEqual(listing(dir), ['run-manifest.ndjson', 'tgt'], 'nothing is left beside the link');
    assert.deepStrictEqual(listing(path.join(dir, 'tgt')), ['real.ndjson'], 'nothing is left beside the target');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a manifest path that is a symbolic link to a file not yet there is placed at that target, and the link is kept', { skip: isDeno ? 'symlinks on Deno' : NO_SYMLINKS }, () => {
  const { dir, link, target } = linkedManifest(false);
  try {
    manifestFiles.placeManifest(link, TEXT, noForeign);
    assert.ok(fs.lstatSync(link).isSymbolicLink(), 'the link is kept');
    assert.strictEqual(fs.readFileSync(target, 'utf8'), TEXT);
    assert.deepStrictEqual(listing(path.join(dir, 'tgt')), ['real.ndjson']);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('D134, vitest: a run that is not full stays green when the process ends before the reporter judges it', { skip: isBun || isDeno ? 'spawns vitest' : false }, () => {
  const { runShardProject } = require('../features/vitest/steps/shard-project.js');
  const exitZero = path.join(ROOT, 'fixtures', 'manifest-integrity', 'exit-zero.reporter.mjs');
  const reporter = require('node:url').pathToFileURL(path.join(ROOT, 'vitest-reporter.mjs')).href;
  const call = (/** @type {string} */ only) => ({ dir: /** @type {const} */ ('twofiles'), manifest: 'run-manifest.ndjson', only: [only] });
  const p = runShardProject('core-d134-filtered-exit', { 'aa.vitest-spec.mjs': call('aa'), 'zz.vitest-spec.mjs': call('zz') }, {
    seed: ['run-manifest.ndjson'], run: false, config: { reporters: ['default', exitZero, reporter] },
  });
  try {
    // A full run with the same reporters is red (the D134 scenario); a name
    // filter makes the run not full, and the exit listener must leave it be.
    const r = p.rerun(['-t', 'aaa first title']);
    assert.strictEqual(r.status, 0, r.output);
    assert.ok(!r.output.includes('unplaced-manifest'), r.output);
    assert.strictEqual(p.manifestBytes('run-manifest.ndjson'), SEED);
  } finally { fs.rmSync(p.dir, { recursive: true, force: true }); }
});

test('D132, two runs at once: a pending file that another run removes while this run reads it counts as none', () => {
  const dir = scratch();
  const lstat = fs.lstatSync;
  try {
    const m = path.join(dir, 'run-manifest.ndjson');
    fs.writeFileSync(m, SEED);
    fs.writeFileSync(`${m}.pending`, manifestFiles.pendingText(SEED, crypto.randomUUID()));
    // The other run's last step removes its pending file just after this run
    // has seen it and before this run opens it.
    /** @type {any} */ (fs).lstatSync = function (/** @type {any[]} */ ...a) {
      const st = lstat.apply(fs, /** @type {any} */ (a));
      if (String(a[0]) === `${m}.pending`) fs.unlinkSync(`${m}.pending`);
      return st;
    };
    assert.strictEqual(manifestFiles.pendingState(m), null);
    fs.lstatSync = lstat; // the placing below is the real one: it removes its own pending file itself
    manifestFiles.placeManifest(m, TEXT, noForeign);
    assert.strictEqual(fs.readFileSync(m, 'utf8'), TEXT);
    assert.deepStrictEqual(listing(dir), ['run-manifest.ndjson']);
  } finally {
    fs.lstatSync = lstat;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('D132: a file already under the run\'s transient name is not the run\'s to remove when the exclusive create fails', () => {
  const dir = scratch();
  try {
    const m = path.join(dir, 'run-manifest.ndjson');
    const id = crypto.randomUUID();
    const foreign = `${m}.pending.${id}`;
    fs.writeFileSync(foreign, 'not the runner\'s\n');
    assert.throws(() => manifestFiles.writePending(m, SEED, id, noForeign), { code: 'EEXIST' });
    assert.strictEqual(fs.readFileSync(foreign, 'utf8'), 'not the runner\'s\n');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('D134, vitest watch mode: a slow judgement of an earlier run does not overwrite the later run\'s', { skip: isDeno ? 'the reporter runs in vitest\'s Node process; it makes its run folder under the temp folder, which the Deno lane may not write' : false }, async () => {
  const { default: Reporter } = await import('../vitest-reporter.mjs');
  let release = () => {};
  /** @type {any} */ let pattern;
  const spec = { project: { name: '' }, moduleId: 'a' };
  const vitest = {
    version: '4.0.0', config: {}, getGlobalTestNamePattern: () => pattern,
    globTestSpecifications: () => new Promise((resolve) => { release = () => resolve([spec]); }),
  };
  const r = new Reporter();
  const env = process.env.GNT_SHARD_DIR; // onInit points the workers at its run folder
  r.onInit(vitest);
  try {
    r.onTestRunStart([spec]);   // run 1: a full run, its glob is slow
    pattern = /one scenario/;   // run 2: the user set a filter
    r.onTestRunStart([spec]);
    await new Promise((resolve) => setImmediate(resolve));
    assert.strictEqual(r.staticFull, false);
    release();
    await new Promise((resolve) => setImmediate(resolve));
    assert.strictEqual(r.staticFull, false, 'run 1\'s late answer must not stand for run 2');
  } finally {
    r.judging = false;
    if (env === undefined) delete process.env.GNT_SHARD_DIR; else process.env.GNT_SHARD_DIR = env;
  }
});
