// @ts-check
'use strict';
// Unit 13b (D160, D161, D162): what a test file's own skip means in a full run and in a run that is not one.
// Each row builds a small suite from code in a folder of its own (fixtures/needs/spawn.js, skipcase.js) and runs it on a
// runtime. Declared limits are pinned here too, so that a change of them is seen.
const test = require('node:test');
const assert = require('node:assert');
const { runCase, RUNTIMES } = require('../fixtures/needs/spawn');
const { skipBody, MANIFEST, SEED, DEFINE } = require('../fixtures/needs/skipcase');

const LIMIT = { timeout: 280000 };
const TWO = 'Feature: Sandboxed\n  Scenario: a sandboxed run is confined\n    Given a thing\n  Scenario: the counter is saved\n    Given a thing\n';
const M2 = 'features2/m.ndjson';
const pendingOf = (/** @type {any} */ r) => (r.pending ? r.pending[MANIFEST] : r.read[`${MANIFEST}.pending`]);
const lines = (/** @type {string} */ out) => (out.match(/error\[untagged-skip\]/g) ?? []).length;

/** @param {string} what @param {any} r */
function red(what, r) {
  assert.ok(r.status !== 0 && r.status !== null, `${what} must be red:\n${r.out}`);
  assert.ok(r.out.includes('error[untagged-skip]'), `${what} must say untagged-skip:\n${r.out}`);
  assert.strictEqual(r.read[MANIFEST], SEED, `${what}: the older manifest stays byte for byte`);
  assert.ok(!pendingOf(r), `${what}: no pending file is left`);
}
/** @param {string} what @param {any} r */
function green(what, r) {
  assert.strictEqual(r.status, 0, `${what} must be green:\n${r.out}`);
  assert.ok(!r.out.includes('untagged-skip'), `${what} must not say untagged-skip:\n${r.out}`);
}

// D162: no manifest asked for, the same verdict as with one.
test('D162: a scenario the test file skips is red when no manifest was asked for, on each runtime', LIMIT, () => {
  for (const rt of RUNTIMES) {
    const r = runCase(rt, { features: { 'sandbox.feature': TWO }, files: { [MANIFEST]: SEED }, read: [MANIFEST],
      body: skipBody(rt, { shape: 'wrapper', opts: '{}' }) });
    assert.ok(r.status !== 0 && r.status !== null, `${rt} must be red:\n${r.out}`);
    assert.strictEqual(lines(r.out), 1, `${rt}: one line for the one scenario:\n${r.out}`);
    assert.ok(r.out.includes('features/sandbox.feature:2: error[untagged-skip]: the test file skipped the scenario "Sandboxed :: a sandboxed run is confined"'), `${rt}:\n${r.out}`);
    assert.strictEqual(r.read[MANIFEST], SEED, `${rt}: nothing is written to disk`);
  }
});

test('D162: a call with no manifest and no skip is green, and writes nothing (the control)', LIMIT, () => {
  for (const rt of RUNTIMES) {
    const r = runCase(rt, { features: { 'sandbox.feature': TWO }, files: { [MANIFEST]: SEED }, read: [MANIFEST],
      body: skipBody(rt, { shape: 'wrapper', match: ['no such title'], opts: '{}' }) });
    green(`${rt} no manifest, no skip`, r);
    assert.strictEqual(r.read[MANIFEST], SEED);
  }
});

test('D162: a call with no manifest on a skipped @skip scenario and a need this host lacks is green (the feature file skips, not the test file)', LIMIT, () => {
  const f = 'Feature: Sandboxed\n  @skip\n  Scenario: a sandboxed run is confined\n    Given a thing\n  Scenario: the counter is saved\n    Given a thing\n';
  for (const rt of RUNTIMES) {
    const r = runCase(rt, { features: { 'sandbox.feature': f }, read: [],
      body: skipBody(rt, { shape: 'wrapper', match: ['no such title'], opts: '{}' }) });
    green(`${rt} @skip, no manifest`, r);
  }
});

// Second read, 7.1: the other half of the title above. A scenario whose need this host lacks, in a call with no manifest,
// is skipped by the call itself and is not a test file's skip (the need is declared in a file beside the test).
test('D162: a call with no manifest and a need this host lacks is green: the unmet scenario is not a test file skip', LIMIT, () => {
  const f = 'Feature: Sandboxed\n  @needs:sandbox\n  Scenario: a sandboxed run is confined\n    Given a thing\n  Scenario: the counter is saved\n    Given a thing\n';
  const needs = `'use strict';\nconst { need } = require(${JSON.stringify(require('node:path').join(__dirname, '..', 'index.js'))});\nmodule.exports = [need('sandbox', 'This host cannot make a sandbox.', () => false)];\n`;
  for (const rt of RUNTIMES) {
    const r = runCase(rt, { features: { 'sandbox.feature': f }, files: { 'needs.cjs': needs }, read: [],
      body: skipBody(rt, { shape: 'wrapper', match: ['no such title'], opts: "{ needs: require('./needs.cjs') }" }) });
    green(`${rt} unmet need, no manifest`, r);
    assert.ok(r.out.includes('unmet') || rt === 'vitest', `${rt}: the unmet line is printed:\n${r.out}`);
  }
});

// D161: every scenario and every check skipped by the test file, a manifest asked for.
test('D161: a test file that skips every title, checks too, is red on Node, Bun and vitest, naming both scenarios; the older manifest stays', LIMIT, () => {
  for (const rt of /** @type {const} */ (['Node', 'Bun'])) {
    const r = runCase(rt, { features: { 'sandbox.feature': TWO }, files: { [MANIFEST]: SEED }, read: [MANIFEST, `${MANIFEST}.pending`],
      body: skipBody(rt, { shape: 'wrapper', match: [''] }) });
    red(`${rt} every title`, r);
    assert.strictEqual(lines(r.out), 2, `${rt}: one line for each scenario:\n${r.out}`);
    assert.ok(r.out.includes('"Sandboxed :: a sandboxed run is confined"') && r.out.includes('"Sandboxed :: the counter is saved"'), `${rt}:\n${r.out}`);
  }
  // vitest: the sentence's own shape, describe.skip around the whole call (the call runs there), and a wrapper
  for (const shape of /** @type {const} */ (['describe', 'wrapper'])) {
    const r = runCase('vitest', { features: { 'sandbox.feature': TWO }, files: { [MANIFEST]: SEED }, read: [MANIFEST, `${MANIFEST}.pending`],
      body: skipBody('vitest', { shape, match: [''] }) });
    red(`vitest ${shape}`, r);
    assert.strictEqual(lines(r.out), 2, `vitest ${shape}:\n${r.out}`);
  }
});

test('declared limit (Deno, D161): the filter cannot be read, so a test file that skips every title is green with no manifest', LIMIT, () => {
  const r = runCase('Deno', { features: { 'sandbox.feature': TWO }, files: { [MANIFEST]: SEED }, read: [MANIFEST],
    body: skipBody('Deno', { shape: 'wrapper', match: [''] }) });
  green('Deno every title', r);
  assert.strictEqual(r.read[MANIFEST], SEED, 'the older manifest stays');
});

test('D161 does not turn a name-filtered run into untagged-skip: Node, Bun and vitest read their filters (the control of the rule)', LIMIT, () => {
  // The filter guard may make such a run red under its own name (the filter ran no scenario); never under untagged-skip.
  const KEEP = 'definers|definitions|the counter is saved';
  /** @param {string} what @param {any} r */
  const notNamed = (what, r) => {
    assert.ok(!r.out.includes('untagged-skip'), `${what} must not say untagged-skip:\n${r.out}`);
    assert.strictEqual(r.read[MANIFEST], SEED, `${what}: the older manifest stays`);
  };
  const base = { features: { 'sandbox.feature': TWO }, files: { [MANIFEST]: SEED }, read: [MANIFEST] };
  notNamed('Node --test-name-pattern', runCase('Node', { ...base, args: ['--test-name-pattern=zzz-nothing'], body: skipBody('Node', { shape: 'wrapper', match: [''] }) }));
  notNamed('Bun -t through the check', runCase('Bun', { ...base, bun: 'check', args: ['-t', KEEP], body: skipBody('Bun', { shape: 'wrapper', match: [''] }) }));
  notNamed('vitest -t', runCase('vitest', { ...base, args: ['-t', KEEP], body: skipBody('vitest', { shape: 'wrapper', match: [''] }) }));
});

test('declared limit (D161): describe.skip around the call on Node and Deno never runs the call, so nothing can be named: green, no manifest', LIMIT, () => {
  for (const rt of /** @type {const} */ (['Node', 'Deno'])) {
    const r = runCase(rt, { features: { 'sandbox.feature': TWO }, files: { [MANIFEST]: SEED }, read: [MANIFEST],
      body: skipBody(rt, { shape: 'describe' }) });
    green(`${rt} describe.skip`, r);
    assert.strictEqual(r.read[MANIFEST], SEED);
  }
});

// D160: a run that is not a full run is not judged, where the runner can tell.
/** @param {import('../fixtures/needs/spawn').Runtime} rt @param {Record<string, any>} extra */
function oneOfTwo(rt, extra) {
  const ext = { a: skipBody(rt, { shape: 'wrapper' }), b: skipBody(rt, { shape: 'wrapper', match: ['no such title'], dir: 'features2', opts: `{ manifest: ${JSON.stringify(M2)} }` }) };
  return runCase(rt, { features: { 'sandbox.feature': TWO }, files: { [MANIFEST]: SEED, 'features2/sandbox.feature': TWO }, read: [MANIFEST], entries: ext, ...extra });
}

test('D160: a run of one test file by its path is not judged on Bun (the check says the run is partial) and on vitest (the reporter knows the run is not full); a full run of both is red', LIMIT, () => {
  red('Bun full', oneOfTwo('Bun', { bun: 'check' }));
  green('Bun one file', oneOfTwo('Bun', { bun: 'check', args: ['a.test.js'] }));
  red('vitest full', oneOfTwo('vitest', {}));
  green('vitest one file', oneOfTwo('vitest', { only: ['a'] }));
});

test('declared limit (D160): Node and Deno give the test file no sign of what the run was asked to run (measured: argv, execArgv and environment are the same for a path and for none), so a run of one test file by path is judged', LIMIT, () => {
  for (const rt of /** @type {const} */ (['Node', 'Deno'])) {
    red(`${rt} full`, oneOfTwo(rt, {}));
    red(`${rt} one file by path (not judged is what D160 asks; the runtime gives no sign)`, oneOfTwo(rt, { only: ['a'] }));
  }
});

test('declared limit (D160): Bun without the check cannot tell a run of one test file by path from a full run, so it is judged', LIMIT, () => {
  const r = oneOfTwo('Bun', { bun: 'plain', only: ['a'] });
  assert.ok(r.status !== 0 && r.out.includes('untagged-skip'), r.out);
});

// D162 and the stubs: the rule for a call with no manifest keeps the older condition that every check of the call ran,
// because a runner function that never runs a body (the in-process tests bind such stubs) is not a test file that skips.
test('declared limit (D162): a call with no manifest whose test file skips every title, checks too, is green (it cannot be told from a stub that runs nothing)', LIMIT, () => {
  for (const rt of /** @type {const} */ (['Node', 'Bun'])) {
    const r = runCase(rt, { features: { 'sandbox.feature': TWO }, read: [],
      body: skipBody(rt, { shape: 'wrapper', match: [''], opts: '{}' }) });
    green(`${rt} every title, no manifest`, r);
  }
});

// Second read, 7.2: D161's declared limit on plain Bun (no check): the filter cannot be read there, so a test file that
// skips every title with a manifest is green and the older manifest stays. Pinned (it was said and not pinned).
test('declared limit (D161): plain Bun without the check, a test file that skips every title with a manifest is green', LIMIT, () => {
  const r = runCase('Bun', { bun: 'plain', features: { 'sandbox.feature': TWO }, files: { [MANIFEST]: SEED }, read: [MANIFEST],
    body: skipBody('Bun', { shape: 'wrapper', match: [''] }) });
  green('Bun plain every title, manifest', r);
  assert.strictEqual(r.read[MANIFEST], SEED, 'the older manifest stays');
});

// Second read, 5.1: the limit above is Node's and Bun's. On vitest with the reporter a skipped scenario shows as a
// skipped vitest test, which a stub registers none of, so the same call is red there, with no manifest too.
test('2R-5.1: on vitest a call with no manifest whose test file skips every title is red (the limit above is not vitest\'s)', LIMIT, () => {
  for (const shape of /** @type {const} */ (['wrapper', 'describe'])) {
    const r = runCase('vitest', { features: { 'sandbox.feature': TWO }, read: [], body: skipBody('vitest', { shape, match: [''], opts: '{}' }) });
    assert.ok(r.status !== 0 && lines(r.out) === 2, `vitest ${shape}:\n${r.out}`);
  }
});

// Second read, 3.2 (c): one test file run by two vitest projects, only the first of which skips a scenario. A skipped
// scenario is judged per project: the second project's passing test does not stand in for it (no manifest, D162).
test('2R-3.2c: on vitest a scenario skipped in one of two projects is named, although the other project ran it', LIMIT, () => {
  const body = "const { test } = await import('vitest');\nconst p1 = globalThis.__vitest_worker__?.ctx?.projectName === 'p1';\n"
    + "const wrapped = Object.assign((name, fn) => (p1 && name.endsWith('a sandboxed run is confined') ? test.skip(name, fn) : test(name, fn)), { skip: test.skip, todo: test.todo });\n"
    + "gnt.bindRunner(wrapped).runFeatures('features', " + "{ sandbox: (reg) => { reg.define(/^a thing$/, () => {}); } }, {});\n";
  const text = "const gnt = (await import(" + JSON.stringify(require('node:path').join(__dirname, '..', 'index.js')) + ")).default;\n" + body;
  const r = runCase('vitest', { features: { 'sandbox.feature': TWO }, read: [], entries: { a: text }, projects: ['p1', 'p2'], body: '' });
  assert.ok(r.status !== 0 && r.out.includes('"Sandboxed :: a sandboxed run is confined"') && lines(r.out) === 1, r.out);
});

// Second read, 3.2 (b): on vitest, a whole call that asks for a manifest and a whole call with none, over one folder in
// one test file, were one claim of the reporter (the later overwrote the manifest path with none): the manifest was never
// placed and nothing said so.
test('2R-3.2b: on vitest a call with a manifest still places it when a call with none runs over the same folder in the same test file', LIMIT, () => {
  const body = skipBody('vitest', { shape: 'wrapper', match: ['no such title'] }) + `bound.runFeatures('features', ${DEFINE}, {});\n`;
  const r = runCase('vitest', { features: { 'sandbox.feature': TWO }, read: [MANIFEST], body });
  assert.strictEqual(r.status, 0, r.out);
  assert.ok((r.read[MANIFEST] ?? '').includes('"status":"passed"'), `the manifest is placed:\n${r.out}`);
});

// Second read, 2.1 (a limit to declare): node:test's programmatic run() with `isolation: 'none'` and a name filter runs the
// test file inside the caller's process, where the filter is in no command-line flag, so it cannot be read: a scenario the
// filter leaves out is named as a test file's skip. The command-line flags (and run() with the default isolation, which
// passes them on) are read. Pinned.
// Node's own API: the Bun and Deno lanes (which run this file too) do not have it.
test('declared limit (D160): node:test run() with isolation none and testNamePatterns cannot be read, so a left-out scenario is named as a skip', { ...LIMIT, skip: !!(process.versions.bun || /** @type {any} */ (globalThis).Deno) }, () => {
  const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gnt-run-api-'));
  try {
    fs.mkdirSync(path.join(dir, 'features'));
    fs.writeFileSync(path.join(dir, 'features', 'alpha.feature'), 'Feature: Alpha\n  Scenario: one passes\n    Given ok\n  Scenario: two passes\n    Given ok\n');
    fs.writeFileSync(path.join(dir, 't.test.js'), `const { runFeatures } = require(${JSON.stringify(path.join(__dirname, '..', 'index.js'))});\n`
      + "runFeatures(require('node:path').join(__dirname, 'features'), { alpha: (r) => r.define(/^ok$/, () => {}) }, { manifest: require('node:path').join(__dirname, 'm.ndjson') });\n");
    fs.writeFileSync(path.join(dir, 'run.js'), "const { run } = require('node:test');\nconst s = run({ files: [require('node:path').join(__dirname, 't.test.js')], isolation: process.argv[2], testNamePatterns: [/one passes/] });\n"
      + "s.on('test:stdout', (e) => process.stdout.write(e.message)); s.on('test:stderr', (e) => process.stdout.write(e.message)); s.on('data', () => {});\n");
    const go = (/** @type {string} */ iso) => require('node:child_process').spawnSync(process.execPath, ['run.js', iso], { cwd: dir, encoding: 'utf8' });
    const none = go('none');
    if (Number(process.versions.node.split('.')[0]) < 23) {
      // Unit 28b (the second CI run, Node 22.17): Node 22 does not apply testNamePatterns under isolation none, so
      // no scenario is left out, both run, and the manifest holds both (measured, Node 22.17.1). Judged by that.
      assert.strictEqual(none.status, 0, none.stdout + none.stderr);
      assert.match(fs.readFileSync(path.join(dir, 'm.ndjson'), 'utf8'), /"title":"two passes","status":"passed"/);
    } else {
      assert.ok(none.status !== 0 && (none.stdout + none.stderr).includes('"Alpha :: two passes"'), none.stdout + none.stderr);
    }
    const process_ = go('process');
    assert.ok(!(process_.stdout + process_.stderr).includes('untagged-skip'), process_.stdout + process_.stderr);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('D162: a body that vitest runs again (retry) in a call with no manifest is not refused, and is not read as a skip', LIMIT, () => {
  const body = "const { test } = await import('vitest');\nlet n = 0;\n"
    + 'const wrapped = Object.assign((name, fn) => test(name, fn), { skip: test.skip, todo: test.todo });\n'
    + "gnt_bind().runFeatures('features', { sandbox: (reg) => { reg.define(/^a thing$/, () => { n += 1; if (n === 1) throw new Error('first try'); }); } }, {});\n";
  const text = body.replace('gnt_bind()', `(await import(${JSON.stringify(require('node:path').join(__dirname, '..', 'index.js'))})).default.bindRunner(wrapped)`);
  const r = runCase('vitest', { features: { 'sandbox.feature': TWO.replace(/  Scenario: the counter is saved\n    Given a thing\n/, '') }, read: [], args: ['--retry=1'], body: text });
  assert.ok(!r.out.includes('invoked again') && !r.out.includes('untagged-skip'), r.out);
});

test('D161: a vitest shard whose test file skips every title gives the verdict of a whole call: red, the scenarios named (the older lines of a shard stay beside them)', LIMIT, () => {
  for (const shape of /** @type {const} */ (['describe', 'wrapper'])) {
    const r = runCase('vitest', { features: { 'sandbox.feature': TWO }, files: { [MANIFEST]: SEED }, read: [MANIFEST, `${MANIFEST}.pending`],
      entries: { a: skipBody('vitest', { shape, match: [''], opts: `{ manifest: ${JSON.stringify(MANIFEST)}, only: ['sandbox'] }` }) } });
    red(`vitest shard ${shape}`, r);
    assert.strictEqual(lines(r.out), 2, `vitest shard ${shape}:\n${r.out}`);
    assert.ok(r.out.includes('no manifest part for'), `the older line of a shard stays:\n${r.out}`);
  }
});

// Fix round, first review F1: `node --test --test-only` is a run filter of Node's own: in a file with no `only` test
// Node runs nothing, the call's checks included. That is a filtered run (D160, D134), not a test file's skip.
test('F1: node --test-only over a file with no only test is not read as a test file that skips every scenario (manifest or none)', LIMIT, () => {
  for (const opts of [undefined, '{}']) {
    const r = runCase('Node', { features: { 'sandbox.feature': TWO }, files: { [MANIFEST]: SEED }, read: [MANIFEST, `${MANIFEST}.pending`],
      args: ['--test-only'], body: skipBody('Node', { shape: 'wrapper', match: ['no such title'], ...(opts ? { opts } : {}) }) });
    assert.ok(!r.out.includes('untagged-skip'), `--test-only (opts ${opts ?? 'manifest'}) must not say untagged-skip:\n${r.out}`);
    assert.strictEqual(r.read[MANIFEST], SEED, 'the older manifest stays');
    assert.ok(!pendingOf(r), 'no pending file');
  }
});

// Second read, finding 2.2: `node --test --test-shard=1/2` runs only the test files of one shard: not a full run (D160).
// The flag is on the child's own command line, so the run is not judged for a skip (manifest or none).
test('2R-2.2: a shard of Node\'s own test files (--test-shard=1/2) is not judged for a test file skip, manifest or none', LIMIT, () => {
  for (const opts of [undefined, '{}']) {
    const r = runCase('Node', { features: { 'sandbox.feature': TWO }, files: { [MANIFEST]: SEED }, read: [MANIFEST, `${MANIFEST}.pending`],
      args: ['--test-shard=1/2'], body: skipBody('Node', { shape: 'wrapper', ...(opts ? { opts } : {}) }) });
    assert.ok(!r.out.includes('untagged-skip'), `--test-shard (opts ${opts ?? 'manifest'}) must not say untagged-skip:\n${r.out}`);
    assert.strictEqual(r.read[MANIFEST], SEED, 'the older manifest stays');
    assert.ok(!pendingOf(r), 'no pending file');
  }
});

// Fix round, first review F2: a name filter that keeps every check of a call and drops a scenario cannot be read on
// Deno and on Bun without the check (D161's own limit), and a call with no manifest is judged there (D162), so the
// dropped scenario is named as a test file's skip. Declared, pinned; the owner's question is in the hand-over.
test('declared limit (D162 against D160/D161): a name filter on Deno and on plain Bun that keeps the checks and drops a scenario, with no manifest, is read as a skip', LIMIT, () => {
  const base = { features: { 'sandbox.feature': TWO }, read: [] };
  const rd = runCase('Deno', { ...base, args: ['--filter', '/existing feature files|complete and unambiguous|the counter is saved/'],
    body: skipBody('Deno', { shape: 'wrapper', match: ['no such title'], opts: '{}' }) });
  assert.ok(rd.out.includes('untagged-skip') && rd.out.includes('"Sandboxed :: a sandboxed run is confined"'), `Deno:\n${rd.out}`);
  const rb = runCase('Bun', { ...base, bun: 'plain', args: ['-t', 'existing feature files|complete and unambiguous|the counter is saved'],
    body: skipBody('Bun', { shape: 'wrapper', match: ['no such title'], opts: '{}' }) });
  assert.ok(rb.out.includes('untagged-skip') && rb.out.includes('"Sandboxed :: a sandboxed run is confined"'), `Bun:\n${rb.out}`);
});

// Fix round, first review F3: with D162 a run of one test file by its path whose call asks for NO manifest is judged
// on Node, Deno and plain Bun (it was green before D162). Pinned, so the change is seen; D160 holds on Bun through the
// check and on vitest only.
test('declared limit (D160 with D162): a run of one test file by its path, no manifest, is judged on Node, Deno and plain Bun (no sign of the path)', LIMIT, () => {
  for (const rt of /** @type {const} */ (['Node', 'Deno', 'Bun'])) {
    const ext = { a: skipBody(rt, { shape: 'wrapper', opts: '{}' }), b: skipBody(rt, { shape: 'wrapper', match: ['no such title'], dir: 'features2', opts: '{}' }) };
    const r = runCase(rt, { features: { 'sandbox.feature': TWO }, files: { 'features2/sandbox.feature': TWO }, read: [], entries: ext, only: ['a'], ...(rt === 'Bun' ? { bun: 'plain' } : {}) });
    assert.ok(r.status !== 0 && r.out.includes('untagged-skip'), `${rt}:\n${r.out}`);
  }
});

// Fix round, first review F5: a body that Bun runs again (retry) in a call with no manifest must not switch off the
// judgement of the other scenarios: the scenario the test file skips is still named.
test('F5: on Bun, a retried body in a call with no manifest does not hide a scenario the test file skipped', LIMIT, () => {
  const body = "const { test } = require('bun:test');\nlet n = 0;\n"
    + "const wrapped = Object.assign((name, fn) => (name.endsWith('a sandboxed run is confined') ? test.skip(name, fn) : test(name, fn, { retry: 1 })), { skip: test.skip, todo: test.todo });\n"
    + "require(" + JSON.stringify(require('node:path').join(__dirname, '..', 'index.js')) + ").bindRunner(wrapped).runFeatures('features', { sandbox: (reg) => { reg.define(/^a thing$/, () => { n += 1; if (n === 1) throw new Error('first try'); }); } }, {});\n";
  const r = runCase('Bun', { features: { 'sandbox.feature': TWO }, read: [], bun: 'plain', body });
  assert.ok(!r.out.includes('invoked again'), r.out);
  assert.ok(r.status !== 0 && r.out.includes('"Sandboxed :: a sandboxed run is confined"') && lines(r.out) === 1, r.out);
});

// Fix round, first review F8: a call with no manifest keeps no path in the set of manifests the process waits for, so a
// pending-timer line of such a call does not claim that a manifest was withheld.
test('F8: a pending timer in a call with no manifest says the run is red and does not say a manifest was withheld (Node)', LIMIT, () => {
  const { run, pendingLines } = require('../fixtures/pending/spawn');
  const r = run('Node', { TIMER_IN: 'saved', TIMER_MS: '300' });
  assert.notStrictEqual(r.status, 0, r.out);
  const l = pendingLines(r);
  assert.strictEqual(l.length, 1, r.out);
  assert.ok(!l[0].includes('writes no manifest'), l[0]);
});
