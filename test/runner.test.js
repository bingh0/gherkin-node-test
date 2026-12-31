// @ts-check
'use strict';
// test/runner.test.js
// Subprocess tests for the parts of the runner whose FAILURE behavior can't
// execute inside a passing suite: runFeatures' guard tests must actually fail
// a real runner invocation (exit code + message), not merely intend to. Each
// fixture is a *.fixture.js file (never auto-discovered by any runner) that
// this test spawns explicitly and asserts on. The suite itself runs under ALL
// THREE runtimes: `node --test` spawns node, `bun test` spawns bun, and
// `deno test` spawns deno.

const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const { StepRegistry, runFeatureFile } = require('../index');
const { NODE_TEST } = require('../fixtures/child-env');

const isBun = !!process.versions.bun;
const isDeno = !!(/** @type {any} */ (globalThis).Deno?.version?.deno);

// runFeatureFile: the thin single-file entry point registers real tests in
// THIS suite — if parsing or binding broke, these scenarios would fail here.
// Deliberately FIRST, before any test() below has registered: under Deno a
// load-time throw after an earlier registration would be silently swallowed,
// so this block sits where its own load errors stay loud on every runtime.
{
  const reg = new StepRegistry();
  reg.define(/^a counter at (\d+)$/, (w, n) => { w.count = Number(n); });
  reg.define(/^I add (\d+)$/, (w, n) => { w.count += Number(n); });
  reg.define(/^the counter is (\d+)$/, (w, n) => assert.strictEqual(w.count, Number(n)));
  runFeatureFile(path.join(__dirname, '..', 'fixtures', 'features', 'good', 'counter.feature'), reg);
}

/**
 * Spawn one or more fixtures under the runtime running this suite.
 * `runTodo` = bun's --todo, which executes todo bodies (node always executes
 * them; Deno never does — it ignores todo bodies). `nodeFlags` = extra
 * node-only runner flags (e.g. isolation modes). `write` = the fixture opts
 * into the run manifest, so the Deno child also gets --allow-write scoped to
 * fixtures/.manifest-out — the documented minimum for that opt-in, and only
 * for it. There is no focus mode: this library never emits only:/test.only,
 * on any runtime.
 * `filter` = a name filter in the runtime's own spelling (node
 * --test-name-pattern=, bun -t, deno --filter).
 * @param {string | string[]} fixture
 * @param {{ runTodo?: boolean, nodeFlags?: string[], write?: boolean, filter?: string, names?: boolean }} [mode]
 *   `names`: on Bun, which does not print passing tests' names, also ask for a
 *   JUnit file and append one `bun-test-name: <name>` line per test to `out`.
 * @returns {{ status: number | null, out: string, stdout: string, stderr: string }}
 */
function runFixture(fixture, mode = {}) {
  const files = (Array.isArray(fixture) ? fixture : [fixture])
    .map((f) => path.join(__dirname, '..', 'fixtures', f));
  // Unit 11 (D82, D109): on Bun a full run places its manifest only through
  // the check that follows the tests, so a run that asks for the manifest
  // written is a full run of one test file and its check.
  if (isBun && mode.write && mode.filter === undefined && files.length === 1 && !mode.runTodo && !mode.names) {
    const c = require('../fixtures/bun-check/client').checkFixture(files[0], {}, null);
    return { status: c.status, out: c.out, stdout: c.out, stderr: '' };
  }
  // Strip the parent test-runner's context vars: with NODE_TEST_CONTEXT set,
  // the child would behave as a runner *child process* (different reporter,
  // different exit semantics) instead of a fresh standalone run.
  const env = { ...process.env, NO_COLOR: '1' };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  // Deno has no --todo (it always ignores todo bodies), so mode.runTodo is
  // node/bun-only (node needs no flag either — it always executes them). The
  // child gets --allow-read ONLY — the documented minimum — so every fixture
  // run re-proves that the library needs no other permission. (NO_COLOR is
  // honored by the Deno runtime itself, outside the permission sandbox.)
  const args = isDeno
    ? ['test', '--no-check', '--allow-read',
      ...(mode.write ? [`--allow-write=${path.join(__dirname, '..', 'fixtures', '.manifest-out')}`] : []),
      ...(mode.filter !== undefined ? ['--filter', mode.filter] : []),
      ...files]
    : isBun
      ? ['test', ...(mode.runTodo ? ['--todo'] : []),
        ...(mode.filter !== undefined ? ['-t', mode.filter] : []), ...files]
      : [...NODE_TEST, ...(mode.nodeFlags || []),
        ...(mode.filter !== undefined ? [`--test-name-pattern=${mode.filter}`] : []), ...files];
  const junit = isBun && mode.names ? path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gnt-junit-')), 'junit.xml') : null;
  if (junit) args.splice(1, 0, '--reporter=junit', `--reporter-outfile=${junit}`);
  const r = spawnSync(process.execPath, args, { encoding: 'utf8', env });
  let extra = '';
  if (junit) {
    const xml = fs.existsSync(junit) ? fs.readFileSync(junit, 'utf8') : '';
    extra = [...xml.matchAll(/<testcase name="([^"]*)"/g)].map((m) => `\nbun-test-name: ${m[1]}`).join('');
    fs.rmSync(path.dirname(junit), { recursive: true, force: true });
  }
  return { status: r.status, out: r.stdout + r.stderr + extra, stdout: r.stdout, stderr: r.stderr };
}

/**
 * Parse the summary counts from each runner's output: node prints "pass 3"
 * (spec and TAP reporters alike), bun prints " 3 pass", deno prints "3 passed".
 * Bun and Deno omit zero counts, so an absent line reads as 0. Matched
 * per-runtime so a count-like phrase in a failure message can't shadow the real
 * summary. Deno folds BOTH @skip and @todo into a single "ignored" count (its
 * node:test bridges todo → Deno.test ignore) — so under Deno `todo` and `skip`
 * both report that merged count; the fixtures here use only one at a time, so
 * the merge is unambiguous for these assertions.
 * @param {string} out
 * @returns {{ pass: number, fail: number, todo: number, skip: number }}
 */
function counts(out) {
  /** @param {string} name */
  const grab = (name) => {
    const m = isBun || isDeno
      ? out.match(new RegExp(`(\\d+) ${name}`)) // bun "3 pass", deno "3 passed"
      : out.match(new RegExp(`${name}(?:ped)? (\\d+)`)); // node reports "skipped N"
    return m ? Number(m[1]) : 0;
  };
  if (isDeno) {
    const ignored = grab('ignored');
    return { pass: grab('passed'), fail: grab('failed'), todo: ignored, skip: ignored };
  }
  return { pass: grab('pass'), fail: grab('fail'), todo: grab('todo'), skip: grab('skip') };
}

test('runFeatures: fully bound features pass, guards included', () => {
  const { status, out } = runFixture('good.fixture.js');
  assert.strictEqual(status, 0, out);
  const c = counts(out);
  assert.strictEqual(c.pass, 3, `orphan guard + feature guard + scenario:\n${out}`);
  assert.strictEqual(c.fail, 0, out);
  assert.strictEqual(c.todo, 0, 'nothing silently TODO');
});

test('runFeatures: an unbound step FAILS the run and prints a paste-ready snippet', () => {
  const { status, out } = runFixture('unbound.fixture.js');
  assert.notStrictEqual(status, 0, 'unbound steps must fail the run');
  assert.match(out, /unbound steps would register as TODO/);
  assert.match(out, /reg\.define\(\/\^an unbound step with \(\\d\+\) and "\(\[\^"\]\*\)"\$\//,
    'failure message contains the generated definition');
  assert.strictEqual(counts(out).todo, 1,
    'the scenario itself registered as TODO — which is why the guard must exist');
});

test('runFeatures: the same unbound feature passes when explicitly wip', () => {
  const { status, out } = runFixture('wip.fixture.js');
  assert.strictEqual(status, 0, out);
  assert.strictEqual(counts(out).todo, 1, 'bootstrap mode: scenario reported as TODO, run stays green');
});

// --- Scenario-scoped wip -----------------------------------------------------
// { feature, scenarios } holds open only the named scenarios (by SOURCE title
// — an outline's title covers every expanded row) while the rest of the
// feature keeps the full unbound-step ratchet. Both wip shapes are ratcheted
// against rot: fully bound but still listed FAILS until the entry is removed.

test('runFeatures: scenario-scoped wip pends exactly the listed scenarios, run stays green', () => {
  const { status, out } = runFixture('scenariowip.fixture.js');
  assert.strictEqual(status, 0, out);
  const c = counts(out);
  assert.strictEqual(c.pass, 3, `orphan guard + feature guard + the enforced scenario:\n${out}`);
  assert.strictEqual(c.todo, 3, `plain pending scenario + BOTH expanded outline rows report as TODO:\n${out}`);
  assert.strictEqual(c.fail, 0, out);
});

test('runFeatures: the ratchet stays tight on scenarios OUTSIDE the wip entry', () => {
  const { status, out } = runFixture('scenariowip-ratchet.fixture.js');
  assert.notStrictEqual(status, 0, 'an unbound step in an uncovered scenario must fail the run');
  assert.match(out, /add their scenarios to 'partial''s wip entry/);
  assert.match(out, /reg\.define\(/, 'failure message contains the paste-ready snippet');
});

test('runFeatures: a wip title naming no scenario FAILS the run', () => {
  const { status, out } = runFixture('scenariowip-orphan.fixture.js');
  assert.notStrictEqual(status, 0, 'a stranded scenario title must fail the run');
  assert.match(out, /wip scenario titles with no matching Scenario\/Scenario Outline/);
  assert.match(out, /'no such scenario'/);
});

test('runFeatures: a fully bound scenario still listed in wip FAILS the run', () => {
  const { status, out } = runFixture('scenariowip-stale.fixture.js');
  assert.notStrictEqual(status, 0, 'a stale scenario entry must fail the run');
  assert.match(out, /wip scenarios in 'partial' are fully bound/);
  assert.match(out, /'ready'/);
});

test('runFeatures: a fully bound feature still listed whole in wip FAILS the run', () => {
  const { status, out } = runFixture('wipstale.fixture.js');
  assert.notStrictEqual(status, 0, 'a stale whole-feature entry must fail the run');
  assert.match(out, /'counter' is fully bound — remove it from wip/);
});

test('runFeatures: a wip basename naming no feature file FAILS the run', () => {
  const { status, out } = runFixture('wiporphan.fixture.js');
  assert.notStrictEqual(status, 0, 'a stranded wip basename must fail the run');
  assert.match(out, /wip entries with no matching \.feature/);
  assert.match(out, /ghost/);
});

test('runFeatures: malformed and conflicting wip entries throw a TypeError at load', () => {
  const { runFeatures } = require('../index');
  const dir = path.join(__dirname, '..', 'fixtures', 'features', 'partial');
  const definers = { 'partial': () => {} };
  assert.throws(
    () => runFeatures(dir, definers, /** @type {any} */ ({ wip: [{ feature: 'partial' }] })),
    /wip entry must be a feature basename or \{ feature, scenarios/);
  assert.throws(
    () => runFeatures(dir, definers, /** @type {any} */ ({ wip: [{ feature: 'partial', scenarios: [] }] })),
    /wip entry must be/, 'an empty scenario list claims nothing — reject the shape');
  assert.throws(
    () => runFeatures(dir, definers,
      { wip: ['partial', { feature: 'partial', scenarios: ['pending thing'] }] }),
    /both as a whole feature and per-scenario/);
});

test('runFeatures: a definer key naming no feature file FAILS the run', () => {
  const { status, out } = runFixture('orphan.fixture.js');
  assert.notStrictEqual(status, 0, 'orphaned definers must fail the run');
  assert.match(out, /definers with no matching \.feature/);
  assert.match(out, /ghost/);
});

// @todo is inverted (xfail) and registered PLAIN since 0.9.0 — the runtimes'
// own todo modes are irreconcilable (node reports a failing todo as passing,
// bun runs bodies only under --todo, Deno never runs them), so the tag's
// semantics live in the body: the declared failure is printed and gates
// nothing, on EVERY runtime including Deno; the run that would first turn
// the scenario green goes red instead, naming the stale tag.
test('runFeatures: @todo failures are printed but do not fail the run', () => {
  const { status, out } = runFixture('todotag.fixture.js');
  assert.strictEqual(status, 0, out);
  assert.match(out, /todo failure/, 'the failure is visible in the output on every runtime');
  assert.match(out, /@todo/, 'the printed line attributes the failure to the tag');
  assert.strictEqual(counts(out).todo, 0, 'no runtime todo-mode involved — the inversion is the verdict');
});

test('runFeatures: a passing @todo scenario fails the run naming the stale tag', () => {
  const { status, out } = runFixture('todotag-stale.fixture.js');
  assert.notStrictEqual(status, 0, `a stale @todo must gate:\n${out}`);
  assert.match(out, /@todo/, out);
  assert.match(out, /stale/, 'the failure names the staleness');
  assert.match(out, /known failing/, 'the failure names the scenario');
});

// @only is rejected identically on EVERY runtime — the runners' focus
// semantics are irreconcilable (Node: inert without --test-only; Bun/Deno:
// focuses its file on every run with no flag, and Deno exits 0 doing it, so a
// committed @only would silently narrow a CI run there). The rejection is a
// registered FAILING test, not a throw (Deno swallows a load-time throw once
// an earlier test has registered), and it is additive: every scenario still
// registers and runs — rejection never narrows the suite it polices.
test('runFeatures: @only is rejected loudly, and the full suite still runs', () => {
  const { status, out } = runFixture('onlytag.fixture.js');
  assert.notStrictEqual(status, 0, 'a committed @only must fail the run');
  assert.match(out, /@only is not supported; run one scenario with/,
    'the rejection names the per-runtime focus alternatives');
  const c = counts(out);
  assert.strictEqual(c.fail, 1, out);
  assert.strictEqual(c.pass, 4,
    `orphan guard + binding guard + BOTH scenarios (tagged one included) still run:\n${out}`);
});

// ONE runFeatures call per test file, on every runtime: a second call is
// refused as a registered failing test (never a throw — under Deno a
// top-level throw after an earlier call has registered a test is silently
// swallowed, which is exactly how a second call's load-time errors would
// vanish). The first call is untouched — its guards and scenarios run.
test('runFeatures: a second call in the same test file is refused loudly', () => {
  const { status, out } = runFixture('twocalls.fixture.js');
  assert.notStrictEqual(status, 0, 'the second call must fail the run');
  assert.match(out, /one call per test file/, 'the rejection names the rule');
  assert.match(out, /Give each feature directory its own test file/, 'and the fix');
  const c = counts(out);
  assert.strictEqual(c.fail, 1, out);
  assert.strictEqual(c.pass, 3, `the FIRST call runs in full (orphan guard + binding guard + scenario):\n${out}`);
});

// The one-call rule is per test FILE, never per process: two files with one
// call each must both register everything. Bun and Deno load every test file
// into one process, so this pins that the file-identity key follows the file
// being collected (Bun.main / Deno.mainModule) rather than the process entry.
test('runFeatures: two test files with one call each are both honored', () => {
  const { status, out } = runFixture(['good.fixture.js', 'wip.fixture.js']);
  assert.strictEqual(status, 0, out);
  const c = counts(out);
  assert.strictEqual(c.fail, 0, out);
  assert.strictEqual(c.pass, 5, `good's 3 (orphan + binding + scenario) + wip's 2 guards must ALL register:\n${out}`);
  assert.strictEqual(c.todo, 1, `wip's unbound scenario still reports as TODO:\n${out}`);
});

// Same rule when node itself goes single-process: --test-isolation=none
// (node >= 22.8) loads every test file into ONE process where require.main
// pins to the FIRST file — the one-call key must still tell the files apart
// (it also keys on the calling file from the stack). Before that fix, the
// second file's entire suite was falsely refused as a "second call".
test('runFeatures: node isolation=none cannot falsely trip the one-call rule', () => {
  if (isBun || isDeno) return; // a node-only execution mode
  const { status, out } = runFixture(['good.fixture.js', 'wip.fixture.js'],
    { nodeFlags: ['--experimental-test-isolation=none'] });
  if (status !== 0 && /bad option/.test(out)) return; // node < 22.8: no such flag
  assert.strictEqual(status, 0, out);
  const c = counts(out);
  assert.strictEqual(c.fail, 0, out);
  assert.strictEqual(c.pass, 5, `both files' suites must register inside the shared process:\n${out}`);
});

test('runFeatures: a non-function definer throws a TypeError at load', () => {
  const { runFeatures } = require('../index');
  const boom = () => runFeatures(path.join(__dirname, '..', 'fixtures', 'features', 'good'),
    /** @type {any} */ ({ 'counter': 42 }));
  assert.throws(boom, /definer for "counter" must be a function, got number/);
  // A THROWING call must not consume the file's one-call slot — the documented
  // load-time error still throws on a retry (it would otherwise be silently
  // replaced by a refused-second-call failing test).
  assert.throws(boom, /definer for "counter" must be a function, got number/);
});

// Duplicate titles are rejected the @only way: a registered failing test,
// additive — both copies still register and pass. The rejection exists because
// the @only rejection's own prescription (--test-name-pattern) silently breaks
// on a duplicated title: the pattern matches every copy.
test('runFeatures: a duplicated scenario title is rejected loudly, both copies still run', () => {
  const { status, out } = runFixture('duptitle.fixture.js');
  assert.notStrictEqual(status, 0, 'a duplicated title must fail the run');
  assert.match(out, /duplicate scenario title/, 'the rejection names the defect');
  assert.match(out, /rename the copies apart/, 'and the fix');
  const c = counts(out);
  assert.strictEqual(c.fail, 1, out);
  assert.strictEqual(c.pass, 4,
    `orphan guard + binding guard + BOTH twin scenarios still run:\n${out}`);
});

// A Feature: header plus narrative and zero scenarios throws at LOAD — before
// any registration, so it is loud on all three runtimes (Deno's swallow only
// eats throws that come after an earlier registration).
test('runFeatures: a feature file with no scenarios fails the run at load', () => {
  const { status, out } = runFixture('noscenarios.fixture.js');
  assert.notStrictEqual(status, 0, 'a zero-scenario feature file must fail the run');
  assert.match(out, /Feature "Overdraft alerts" has no scenarios/);
});

// --- The run manifest ---------------------------------------------------------
// runFeatures({ manifest }) writes one sorted {file, title, status} NDJSON row
// per registered scenario, byte-identical across runtimes and platforms, and
// ONLY when the full run was observed. See createManifestWriter in index.js.

/** The manifest path a fixture writes to, and its expected-row builder. */
const manifestOut = (/** @type {string} */ name) =>
  path.join(__dirname, '..', 'fixtures', '.manifest-out', name);
// Expected rows are LITERAL relative paths — `file` is recorded relative to
// the manifest's own directory (fixtures/.manifest-out here); see
// test/manifest.test.js for why the bytes are pinned.
const manifestRow = (/** @type {string} */ dir, /** @type {string} */ feature) => {
  const file = ['..', 'features', dir, feature].join('/');
  return (/** @type {string} */ title, /** @type {string} */ status) =>
    JSON.stringify({ file, title, status });
};

test('runFeatures: the manifest records every scenario as a sorted row, statuses from tags never bodies', () => {
  const outFile = manifestOut('mixed.ndjson');
  fs.rmSync(outFile, { force: true });
  const { status, out } = runFixture('manifest.fixture.js', { write: true });
  assert.strictEqual(status, 0, out);
  const row = manifestRow('manifest', 'mixed.feature');
  // Sorted by title (one file); expanded outline rows land individually;
  // @skip/@todo/unbound come from registration, so these bytes are identical
  // on node, bun, and Deno even though they disagree about running todo bodies.
  assert.strictEqual(fs.readFileSync(outFile, 'utf8'), [
    '{"run-manifest":1}',
    row('passes', 'passed'),
    row('pending thing', 'unbound'),
    row('skipped one', 'skipped'),
    row('sweep 1 [1]', 'passed'),
    row('sweep 2 [2]', 'passed'),
    row('todo one', 'todo'),
  ].join('\n') + '\n');
});

test('runFeatures: a red run still writes its manifest, recording the failure honestly', () => {
  const outFile = manifestOut('red.ndjson');
  fs.rmSync(outFile, { force: true });
  const { status, out } = runFixture('manifestfail.fixture.js', { write: true });
  assert.notStrictEqual(status, 0, 'the failing scenario must still fail the run');
  const row = manifestRow('manifestfail', 'red.feature');
  assert.strictEqual(fs.readFileSync(outFile, 'utf8'), [
    '{"run-manifest":1}',
    row('fails', 'failed'),
    row('passes', 'passed'),
  ].join('\n') + '\n', out);
});

// A name-filtered run leaves scenario bodies unexecuted, so the manifest must
// NOT be written: a partial account overwriting a full one would be exactly
// the silent-coverage lie the manifest exists to expose. Node-only spawn (the
// filter flag differs per runtime); the write-on-complete rule it pins is
// runtime-independent and covered in-process by test/manifest.test.js.
test('runFeatures: a name-filtered run never writes the manifest', () => {
  if (isBun || isDeno) return;
  const outFile = manifestOut('mixed.ndjson');
  fs.rmSync(outFile, { force: true });
  const { out } = runFixture('manifest.fixture.js',
    { nodeFlags: ['--test-name-pattern', 'passes'] });
  assert.strictEqual(fs.existsSync(outFile), false,
    `a filtered run observed only part of the suite and must not write:\n${out}`);
});

// --- The name-filter guard ---------------------------------------------------
// A run whose name filter leaves no scenario to run is red (see the guard's
// comment in index.js). Every proof here is a real child run asserted on its
// exit status AND its output. The three-scenario trio fixture is the subject;
// features/honest-run.feature binds the same three runs as scenarios.

const TRIO_DIR = JSON.stringify(path.join(__dirname, '..', 'fixtures', 'features', 'trio'));
const GUARD = /gherkin-node-test: [^\n]*(?:ran no scenario|left no scenario|matched no runnable scenario, only wip-held ones|a scenario it matched has no step code)[^\n]*/;
const nodeOnly = isBun || isDeno ? 'node-only: the filter text, the skip pattern and the second-filter refusal exist only on node' : false;

test('filter guard: a filter that matches only a runner check is red and says so, per runtime', () => {
  const { status, out } = runFixture('trio.fixture.js', { filter: 'step definitions are complete' });
  assert.notStrictEqual(status, 0, out);
  const line = (out.match(GUARD) || [])[0];
  assert.ok(line, `the refusal line is printed:\n${out}`);
  assert.ok(line.includes(`ran no scenario in ${TRIO_DIR}`), line);
  assert.strictEqual(counts(out).pass >= 1, true, `the check itself ran and passed:\n${out}`);
});

test('filter guard: a filter that runs a scenario is not refused', () => {
  const { status, out } = runFixture('trio.fixture.js', { filter: 'first balances' });
  assert.strictEqual(status, 0, out);
  assert.strictEqual(counts(out).pass, 1, `one body ran, two did not:\n${out}`);
  assert.doesNotMatch(out, GUARD);
});

test('filter guard: a real failure outranks the refusal', () => {
  const { status, out } = runFixture('orphan.fixture.js', { filter: 'map only to existing' });
  assert.notStrictEqual(status, 0, out);
  assert.match(out, /definers with no matching \.feature/, `the check's own failure is shown:\n${out}`);
  assert.doesNotMatch(out, GUARD, 'no refusal line on top of a real failure');
});

test('filter guard: an unfiltered green run is not refused', () => {
  const { status, out } = runFixture('trio.fixture.js');
  assert.strictEqual(status, 0, out);
  assert.doesNotMatch(out, GUARD);
});

test('filter guard (node): the refusal names the filter, in either spelling, once', { skip: nodeOnly }, () => {
  if (isBun || isDeno) return;
  for (const flags of [['--test-name-pattern=zzz'], ['--test-name-pattern', 'zzz']]) {
    const { status, out } = runFixture('trio.fixture.js', { nodeFlags: flags });
    assert.notStrictEqual(status, 0, out);
    assert.strictEqual(out.split(`the filter "zzz" ran no scenario in ${TRIO_DIR}`).length - 1, 1,
      `the line appears exactly once for ${flags.join(' ')}:\n${out}`);
  }
});

test('filter guard (node): a regex-form filter that runs a scenario is not refused', { skip: nodeOnly }, () => {
  if (isBun || isDeno) return;
  const { status, out } = runFixture('trio.fixture.js', { nodeFlags: ['--test-name-pattern=/FIRST/i'] });
  assert.strictEqual(status, 0, out);
  assert.strictEqual(counts(out).pass, 1, out);
});

test('filter guard (node): a skip pattern that deselects every scenario is red; one that skips one is green', { skip: nodeOnly }, () => {
  if (isBun || isDeno) return;
  const all = runFixture('trio.fixture.js', { nodeFlags: ['--test-skip-pattern=Trio'] });
  assert.notStrictEqual(all.status, 0, all.out);
  assert.ok(all.out.includes(`gherkin-node-test: the skip pattern "Trio" left no scenario to run in ${TRIO_DIR}; nothing ran`), all.out);
  const one = runFixture('trio.fixture.js', { nodeFlags: ['--test-skip-pattern=first balances'] });
  assert.strictEqual(one.status, 0, one.out);
  assert.strictEqual(counts(one.out).pass, 4, `two guards and two scenarios ran:\n${one.out}`);
  assert.doesNotMatch(one.out, GUARD);
});

test('filter guard (node): a filter and a skip pattern together are both named', { skip: nodeOnly }, () => {
  if (isBun || isDeno) return;
  const { status, out } = runFixture('trio.fixture.js',
    { nodeFlags: ['--test-name-pattern=zzz', '--test-skip-pattern=yyy'] });
  assert.notStrictEqual(status, 0, out);
  assert.ok(out.includes(`the filter "zzz" and the skip pattern "yyy" left no scenario to run in ${TRIO_DIR}`), out);
});

test('filter guard (node): a filter that matches only wip-held scenarios says so', { skip: nodeOnly }, () => {
  if (isBun || isDeno) return;
  const held = runFixture('scenariowip.fixture.js', { filter: 'pending' });
  assert.notStrictEqual(held.status, 0, held.out);
  assert.match(held.out, /the filter "pending" matched no runnable scenario, only wip-held ones, in ".*partial"; nothing ran/);
  assert.strictEqual(counts(held.out).todo, 3, `the three pending scenarios were what matched:\n${held.out}`);
  const mixed = runFixture('scenariowip.fixture.js', { filter: 'ready|pending' });
  assert.strictEqual(mixed.status, 0, mixed.out);
  assert.doesNotMatch(mixed.out, GUARD);
});

test('filter guard (node): a second, different name filter is refused at load, in either spelling', { skip: nodeOnly }, () => {
  if (isBun || isDeno) return;
  for (const flags of [
    ['--test-name-pattern=zzz', '--test-name-pattern=first'],
    ['--test-name-pattern', 'zzz', '--test-name-pattern', 'first'],
  ]) {
    const { status, out } = runFixture('trio.fixture.js', { nodeFlags: flags });
    assert.notStrictEqual(status, 0, out);
    assert.ok(out.includes('two name filters were given, "zzz", "first"; no scenario ran'), out);
    assert.doesNotMatch(out, /✔ Trio ::/, `no scenario body ran:\n${out}`);
  }
  // The same filter twice is one filter.
  const same = runFixture('trio.fixture.js',
    { nodeFlags: ['--test-name-pattern=first', '--test-name-pattern=first'] });
  assert.strictEqual(same.status, 0, same.out);
});

// --- Filter guard: directories with nothing runnable --------------------------
// A directory whose scenarios are all held (unbound + wip) or all @skip has no
// runnable body, so a name filter cannot have "ran no scenario" said of it.

test('filter guard (node): a filter over a directory of only wip-held scenarios is not refused', { skip: nodeOnly }, () => {
  if (isBun || isDeno) return;
  const { status, out } = runFixture('wip.fixture.js', { filter: 'zzz' });
  assert.strictEqual(status, 0, out);
  assert.doesNotMatch(out, GUARD);
  assert.doesNotMatch(out, /the filter "zzz"/, out);
});

test('filter guard (node): a filter over a directory of only @skip scenarios is not refused', { skip: nodeOnly }, () => {
  if (isBun || isDeno) return;
  const { status, out } = runFixture('skiponly.fixture.js', { filter: 'zzz' });
  assert.strictEqual(status, 0, out);
  assert.doesNotMatch(out, GUARD);
  assert.doesNotMatch(out, /the filter "zzz"/, out);
});

test('filter guard: an unfiltered run of an all-@skip bound directory is green with no guard line, per runtime', () => {
  const { status, out } = runFixture('skiponly.fixture.js');
  assert.strictEqual(status, 0, out);
  assert.doesNotMatch(out, GUARD);
  assert.strictEqual(counts(out).fail, 0, out);
});

test('filter guard (node): a filter that matches no runnable scenario beside a wip-held one gets the plain line', { skip: nodeOnly }, () => {
  if (isBun || isDeno) return;
  const { status, out } = runFixture('scenariowip.fixture.js', { nodeFlags: ['--test-name-pattern=zzz'] });
  assert.notStrictEqual(status, 0, out);
  assert.ok(out.includes('gherkin-node-test: the filter "zzz" ran no scenario in '), out);
  assert.doesNotMatch(out, /only wip-held ones/, 'nothing wip-held ran, so the wip-held line must not appear');
});

// --- The failure information line goes to stderr -------------------------------

// Where each runtime puts a child's stderr differs (`node --test` and
// `deno test` fold it into the runner's stdout), so the channel is proven where
// it is observable: node by running the fixture file directly (no runner in
// between), bun through its own runner (which keeps stderr apart); Deno skips.
const channelSkip = isDeno ? 'deno: `deno test` folds the child\'s stderr into stdout, so the channel is unobservable there' : false;

test('failure line: the role line is on stderr and not on stdout', { skip: channelSkip }, () => {
  if (isDeno) return;
  const line = 'gherkin-node-test: role.feature: scenario "the last step fails": step `And a check that fails` (line 5) failed; role: Then';
  const file = path.join(__dirname, '..', 'fixtures', 'failrole.fixture.js');
  const env = { ...process.env, NO_COLOR: '1' };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  const r = isBun
    ? runFixture('failrole.fixture.js')
    : spawnSync(process.execPath, [file], { encoding: 'utf8', env });
  assert.notStrictEqual(r.status, 0, `${r.stdout}${r.stderr}`);
  assert.ok(r.stderr.includes(line), `stderr carries the line:\n${r.stderr}`);
  assert.ok(!r.stdout.includes(line), `stdout does not:\n${r.stdout}`);
});

test('failure line: a cleanup-only failure says "cleanup failed", names no step, and the run is red with the cleanup error', () => {
  const { status, out } = runFixture('cleanupfail.fixture.js');
  assert.notStrictEqual(status, 0, out);
  const lines = out.split('\n').filter((l) => l.includes('gherkin-node-test: cleanup.feature:'));
  assert.strictEqual(lines.length, 1, `one information line:\n${out}`);
  assert.ok(lines[0].endsWith('scenario "only the cleanup fails": cleanup failed'), lines[0]);
  assert.ok(!lines[0].includes('step `'), lines[0]);
  assert.ok(out.includes('the cleanup itself broke'), `the cleanup's own error is shown:\n${out}`);
});

// --- Sharding on a native runner ------------------------------------------------
// `only` needs the vitest reporter. On node, bun and Deno there is none: the call
// is ONE failing test that says so, and registers nothing else (no scenario, no
// check). No vitest is needed to prove it, so every native lane runs this.
test('runFeatures: a call with only on a native runtime is the one failing test', () => {
  const { status, out } = runFixture('shardonly.fixture.js');
  assert.notStrictEqual(status, 0, out);
  assert.match(out, /runFeatures: only needs the gherkin-node-test reporter/);
  const c = counts(out);
  assert.strictEqual(c.fail, 1, out);
  assert.strictEqual(c.pass, 0, `nothing else registered:\n${out}`);
});

// --- Names: feature names, test names, and the name filter's reasons (D95, D96, D145, D32, D55) ---
// A refusal at load is shown differently by each runtime, but its text, with
// the name in brackets, is on the output of every one.

const NAMES = path.join(__dirname, '..', 'fixtures', 'names');
const NAMES_REL = 'fixtures/names';

/**
 * No scenario of the folder ran, on every runtime: no step printed its marker
 * and no test passed (a refusal at load leaves only the runner's failing test).
 * @param {string} out
 */
function nothingRan(out) {
  // step-lint: allow unearned-absence -- guarded: the distinct-names test asserts this marker on a run that does run its scenarios
  assert.ok(!out.includes('gnt-fixture: a scenario step ran'), `a scenario step ran:\n${out}`);
  assert.strictEqual(counts(out).pass, 0, `no test passed:\n${out}`);
}

test('names: feature files with names of their own give each scenario its own test name', () => {
  const { status, out } = runFixture('names/distinct.fixture.js', { names: true });
  assert.strictEqual(status, 0, out);
  // Bun does not print passing tests' names: there, the count shows both scenarios ran
  // (the orphan check, two feature checks and two scenarios).
  assert.strictEqual(counts(out).pass, 5, out);
  assert.ok(out.includes('gnt-fixture: a scenario step ran'), `the scenarios' steps ran (the marker the refusal tests look for):\n${out}`);
  // Node and Deno print each passing test's name; Bun's JUnit file gives them (names: true above).
  assert.ok(out.includes('Counter :: a total is shown') && out.includes('Ledger :: a total is shown'), out);
  assert.doesNotMatch(out, /error\[/);
});

test('names: two files declaring one feature name are refused, naming both files and the line of each', () => {
  const { status, out } = runFixture('names/samename.fixture.js');
  assert.notStrictEqual(status, 0, out);
  assert.ok(out.includes(`${NAMES_REL}/samename/counter.feature:3: error[duplicate-feature-name]: the feature name "Counter" `
    + `is also declared by ${NAMES_REL}/samename/tally.feature:3. Give each feature file in a folder a name of its own.`), out);
  nothingRan(out);
});

test('names: two scenarios that would share a test name are refused, naming both scenarios, files and lines', () => {
  const { status, out } = runFixture('names/sharedtest.fixture.js');
  assert.notStrictEqual(status, 0, out);
  assert.ok(out.includes(`${NAMES_REL}/sharedtest/counter.feature:4: error[duplicate-test-name]: the scenario "totals :: a total is shown" `
    + 'has the test name "Counter :: totals :: a total is shown", which the scenario "a total is shown" at '
    + `${NAMES_REL}/sharedtest/totals.feature:4 also has.`), out);
  assert.doesNotMatch(out, /duplicate-feature-name/, 'the feature names differ, so only the test name is refused');
  nothingRan(out);
});

test('names: two feature names that differ only in letter case are two names, and load green', () => {
  const { status, out } = runFixture('names/cases.fixture.js');
  assert.strictEqual(status, 0, out);
  assert.strictEqual(counts(out).pass, 5, out);
  assert.doesNotMatch(out, /error\[/);
});

test('names: outline rows count by their expanded test names, at the outline\'s line', () => {
  const { status, out } = runFixture('names/outlinerows.fixture.js');
  assert.notStrictEqual(status, 0, out);
  assert.ok(out.includes(`${NAMES_REL}/outlinerows/a.feature:2: error[duplicate-test-name]: the scenario "x :: adds 2 [2]" `
    + 'has the test name "Rows :: x :: adds 2 [2]", which the scenario "adds 2 [2]" at '
    + `${NAMES_REL}/outlinerows/b.feature:2 also has.`), out);
});

test('names: a title used twice in ONE file keeps the 0.12.1 duplicate-title refusal and gets no new name', () => {
  const { status, out } = runFixture('duptitle.fixture.js');
  assert.notStrictEqual(status, 0, out);
  assert.match(out, /duplicate scenario title/);
  assert.doesNotMatch(out, /error\[/);
});

// D32 / D55. Per runtime: the filter's text is readable on node only, so the
// reason is given on node; Bun and Deno get the general line, which names no
// reason (it cannot know which scenario the filter matched).
const GLOWS = 'glows';
const NO_CODE = 'a scenario it matched has no step code and is in no debt register, so nothing ran';

test('name filter (node): a filter that matches only a scenario with no step code gives that reason, not the register\'s', { skip: nodeOnly }, () => {
  if (isBun || isDeno) return;
  const { status, out } = runFixture('names/unbound.fixture.js', { filter: GLOWS });
  assert.notStrictEqual(status, 0, out);
  assert.ok(out.includes(`gherkin-node-test: the filter "${GLOWS}" matched no runnable scenario in ${JSON.stringify(path.join(NAMES, 'unbound'))}; ${NO_CODE}`), out);
  assert.doesNotMatch(out, /only wip-held/);
});

test('name filter (node): a directory whose only scenario has no step code is red under a filter that matches it', { skip: nodeOnly }, () => {
  if (isBun || isDeno) return;
  const { status, out } = runFixture('names/unboundonly.fixture.js', { filter: GLOWS });
  assert.notStrictEqual(status, 0, out);
  assert.ok(out.includes(NO_CODE), out);
});

test('name filter (node): a held scenario, listed in the register, keeps the register\'s line (D55)', { skip: nodeOnly }, () => {
  if (isBun || isDeno) return;
  const { status, out } = runFixture('names/held.fixture.js', { filter: GLOWS });
  assert.notStrictEqual(status, 0, out);
  assert.ok(out.includes(`the filter "${GLOWS}" matched no runnable scenario, only wip-held ones, in ${JSON.stringify(path.join(NAMES, 'held'))}; nothing ran`), out);
  assert.doesNotMatch(out, /no step code/);
});

test('name filter (node): one unbound and one held scenario matched together: the no-step-code line, worded for more than one', { skip: nodeOnly }, () => {
  if (isBun || isDeno) return;
  const { status, out } = runFixture('names/mixed.fixture.js', { filter: 'counter (glows|gleams)' });
  assert.notStrictEqual(status, 0, out);
  assert.ok(out.includes(`matched no runnable scenario in ${JSON.stringify(path.join(NAMES, 'mixed'))}; ${NO_CODE}`), out);
  assert.doesNotMatch(out, /the scenario it matched|only wip-held/);
  assert.strictEqual(counts(out).todo, 2, `both placeholders were what matched:\n${out}`);
});

// Unit 6 pinned that a run a name filter leaves with nothing to run overwrote
// the manifest on disk at load. Unit 7 (D21, D134) changed it knowingly: a run
// places only once every check of the call has run as well as every scenario,
// and a name filter skips the checks, so the older manifest stays, on all
// three runtimes. The exit status is the D32 verdict (red on node and Deno;
// Bun runs no end-of-file hook for placeholders, so it is green).
test('name filter with a manifest: a filter that reaches only a scenario with no step code leaves the older manifest as it was (D21, D134)', () => {
  const outFile = manifestOut('names-unbound.ndjson');
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  const seeded = '{"run-manifest":1}\n{"file":"seed.feature","title":"already here","status":"passed"}\n';
  fs.writeFileSync(outFile, seeded);
  const { status, out } = runFixture('names/unboundmanifest.fixture.js', { filter: GLOWS, write: true });
  if (isBun) assert.strictEqual(status, 0, out); else assert.notStrictEqual(status, 0, out);
  assert.strictEqual(fs.readFileSync(outFile, 'utf8'), seeded, `the older manifest is left as it was:\n${out}`);
  assert.ok(!fs.existsSync(`${outFile}.pending`), 'and no pending file is written');
});

// Bun and Deno cannot expose the filter's text, so neither can say which
// scenario it matched. Deno ends the file red with the general line (also for
// a folder of nothing but placeholders that no register lists). Bun runs no
// end-of-file hook and no exit listener when only todo placeholders match
// (measured, Bun 1.4.4: no afterAll, no beforeAll, no process exit event, no
// timer), so on Bun a filter that reaches only placeholders is green, whether
// or not the folder has runnable scenarios; this test pins that today.
test('name filter (Bun, Deno): a filter that reaches only placeholders gets the general line on Deno, and is green on Bun', { skip: isBun || isDeno ? false : 'Bun and Deno only' }, () => {
  for (const fx of ['names/unbound.fixture.js', 'names/held.fixture.js', 'names/unboundonly.fixture.js']) {
    const { status, out } = runFixture(fx, { filter: GLOWS });
    assert.doesNotMatch(out, /only wip-held|no step code/, 'the runtime cannot show which scenario matched');
    if (isBun) {
      assert.strictEqual(status, 0, `${fx}:\n${out}`);
      assert.doesNotMatch(out, GUARD);
    } else {
      assert.notStrictEqual(status, 0, `${fx}:\n${out}`);
      assert.match(out, /gherkin-node-test: a name filter ran no scenario in /);
    }
  }
});
