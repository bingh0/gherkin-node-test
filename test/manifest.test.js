// @ts-check
'use strict';
// test/manifest.test.js
// In-process tests for the run manifest. The subprocess proofs (real exit
// codes, real runner semantics, Deno's --allow-write minimum) live in
// test/runner.test.js; here the recorder's own rules are pinned through
// bindRunner with a stub test fn, so all three runtimes exercise them without
// spawning children: sorted NDJSON rows in fixed key order, failure recorded
// AND propagated, write-only-on-complete, and loud shape errors at load.
// Output goes to fixtures/.manifest-out (gitignored) — the same directory the
// Deno CI lane grants --allow-write on.
// Unit 9b (D151): on Node and Deno a manifest is placed when the process ends,
// so every test that reads a manifest, or that proves none is written, runs
// its stub run in a process of its own (ChildRun of test/steps/world.js, the
// definers of fixtures/subrun/definers.js) and looks after that process ended.

const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const { bindRunner, runFeatures } = require('../index');
const { ChildRun } = require('./steps/world');

const OUT_DIR = path.join(__dirname, '..', 'fixtures', '.manifest-out');
fs.mkdirSync(OUT_DIR, { recursive: true });

/**
 * A stub method-form test fn (bindRunner's required shape): plain
 * registrations are collected for the test to execute by hand; skip/todo
 * bodies are collected separately and never executed, exactly like a real
 * runner in its strictest common denominator (Deno).
 */
function stubTest() {
  /** @type {{ title: string, fn: () => (void | Promise<void>) }[]} */
  const bodies = [];
  /** @type {string[]} */
  const shelved = [];
  const t = /** @type {any} */ (
    (/** @type {string} */ title, /** @type {() => any} */ fn) => { bodies.push({ title, fn }); });
  t.skip = (/** @type {string} */ title) => { shelved.push(title); };
  t.todo = (/** @type {string} */ title) => { shelved.push(title); };
  return { t, bodies, shelved };
}

/**
 * Execute collected bodies sequentially, returning each rejection instead of
 * throwing — guard tests and scenarios both live in `bodies`.
 * @param {{ title: string, fn: () => (void | Promise<void>) }[]} bodies
 * @returns {Promise<{ title: string, error: unknown }[]>}
 */
async function execute(bodies) {
  const failures = [];
  for (const b of bodies) {
    try { await b.fn(); } catch (e) { failures.push({ title: b.title, error: e }); }
  }
  return failures;
}

// Expected rows are LITERAL relative paths — `file` is recorded relative to
// the manifest's own directory (fixtures/.manifest-out here), and pinning the
// exact bytes is the point: an absolute path leaking into a row is the defect
// this format rule exists to prevent.
const row = (/** @type {string} */ dir, /** @type {string} */ feature) => {
  const file = ['..', 'features', dir, feature].join('/');
  return (/** @type {string} */ title, /** @type {string} */ status) =>
    JSON.stringify({ file, title, status });
};

test('manifest: a full run writes sorted rows, fixed key order, trailing newline', () => {
  const outFile = path.join(OUT_DIR, 'inproc-full.ndjson');
  fs.rmSync(outFile, { force: true });
  const opts = { wip: [{ feature: 'mixed', scenarios: ['pending thing'] }], manifest: outFile };
  // Registration alone: the child registers and runs nothing.
  new ChildRun().registerDir('manifest', 'mixed', opts).run([]);
  assert.strictEqual(fs.existsSync(outFile), false,
    'nothing may be written at registration time — outcomes have not run yet');
  const res = new ChildRun().registerDir('manifest', 'mixed', opts).run();
  assert.deepStrictEqual(res.failures, [], 'guards and scenarios all pass');
  const r = row('manifest', 'mixed.feature');
  assert.strictEqual(fs.readFileSync(outFile, 'utf8'), [
    '{"run-manifest":1}',
    r('passes', 'passed'),
    r('pending thing', 'unbound'),
    r('skipped one', 'skipped'),
    r('sweep 1 [1]', 'passed'),
    r('sweep 2 [2]', 'passed'),
    r('todo one', 'todo'),
  ].join('\n') + '\n');
});

test('manifest: a failing scenario is recorded as failed AND still propagates', () => {
  const outFile = path.join(OUT_DIR, 'inproc-fail.ndjson');
  fs.rmSync(outFile, { force: true });
  const res = new ChildRun().registerDir('manifestfail', 'red', { manifest: outFile }).run();
  assert.strictEqual(res.failures.length, 1, 'recording must never swallow the failure');
  assert.match(res.failures[0].error.message, /red/);
  const r = row('manifestfail', 'red.feature');
  assert.strictEqual(fs.readFileSync(outFile, 'utf8'), [
    '{"run-manifest":1}',
    r('fails', 'failed'),
    r('passes', 'passed'),
  ].join('\n') + '\n');
});

test('manifest: an incomplete run never writes', () => {
  const outFile = path.join(OUT_DIR, 'inproc-partial.ndjson');
  fs.rmSync(outFile, { force: true });
  // A filtered run seen from inside: the usual name filter leaves the call's check titles out too, so the child skips
  // them and one scenario, and (unit 13b, D161) on Node it also carries the filter flag, which the runner reads: with
  // the flag the run is not a full run and is not judged. Bun and Deno children read no filter, and with the checks
  // unrun the run is not judged there either (a declared limit). Without the flag the same skips are a test file's
  // own and the run is red under untagged-skip (test/file-skips-full-run.test.js).
  const res = new ChildRun().registerDir('manifest', 'mixed', {
    wip: [{ feature: 'mixed', scenarios: ['pending thing'] }],
    manifest: outFile,
  }).run([{ skip: [
    'Mixed :: passes',
    'step definers and wip entries map only to existing feature files',
    'mixed :: step definitions are complete outside wip and unambiguous',
  ] }], { nodeFlags: ['--test-name-pattern=zzz-no-such-title'] });
  // The child ended cleanly: a placing at its end that threw would show here, not as a file (second read, 8B).
  assert.strictEqual(res.status, 0, res.out);
  assert.strictEqual(fs.existsSync(outFile), false,
    'a partial account must not be written, let alone overwrite a full one');
});

// vitest's retry and repeats re-invoke the SAME registered body — and assign
// opposite verdicts to the same rerun sequence (fail-then-pass passes under
// retry, fails under repeats), indistinguishable from inside the body. The
// recorder refuses the combination loudly (the @only doctrine): the second
// invocation throws a named error and poisons every future write.
test('manifest: a re-invoked scenario body is refused loudly and the manifest is never written', () => {
  const outFile = path.join(OUT_DIR, 'inproc-reinvoke.ndjson');
  fs.rmSync(outFile, { force: true });
  const fails = { only: ['Red :: fails'] };
  const res = new ChildRun().registerDir('manifestfail', 'red', { manifest: outFile })
    // The last action runs every other body, the call's checks included, so
    // that every outcome is observed and only the poison withholds (unit 9b:
    // with "passes" alone the checks never ran and the run was not full,
    // which withheld it as well, so the test could not fail).
    .run([fails, fails, fails, { skip: ['Red :: fails'] }]);
  const [first, second, third, passes] = res.actions.map((a) => a.failures.map((f) => f.message));
  assert.match(first[0] ?? '', /red/, 'first invocation fails normally');
  assert.match(second[0] ?? '', /invoked again after its outcome was recorded/,
    'the retry-shaped second invocation is refused by name');
  assert.match(third[0] ?? '', /run manifest/, 'every further invocation stays loud');
  assert.deepStrictEqual(passes, []);
  assert.strictEqual(fs.existsSync(outFile), false,
    'all outcomes were observed, but the poisoned account must never be written');
});

test('manifest: an empty feature directory is refused before any account is claimed', () => {
  // 0.9.0: a directory with nothing to enforce is a registered refusal, not a
  // zero-byte account — the empty-account rationale ("visibly empty is an
  // account") lost to the honest-run contract's refusal ("nothing was
  // enforced" must be loud, not a green file). No manifest may be written OR
  // claimed: a refused call must not block a corrected retry's path.
  const emptyDir = path.join(OUT_DIR, 'features-empty');
  fs.mkdirSync(emptyDir, { recursive: true });
  const outFile = path.join(OUT_DIR, 'inproc-empty.ndjson');
  fs.rmSync(outFile, { force: true });
  const res = new ChildRun().registerDir(emptyDir, 'none', { manifest: outFile }).run();
  assert.strictEqual(res.failures.length, 1, 'the refusal is the one registered test');
  assert.match(res.failures[0].error.message, /no \.feature files were found/);
  assert.strictEqual(fs.existsSync(outFile), false, 'a refused run writes no account');
});

// The write happens in the last scenario's finally — the same precedence
// executeSteps gives cleanup errors applies: the scenario's own failure
// outranks a write failure, and a green last scenario surfaces it loudly.
test('manifest: a scenario failure outranks the write failure it triggers', () => {
  // D164 (unit 18): each case runs in a process of its own (ChildRun): on Bun a call with a manifest in the test process
  // of a checked run would claim a manifest there, and the check would judge a stub's scenarios, which Bun's report does
  // not list. The assertions are the ones this test always made, on each action's failures.
  const badPath = (/** @type {string} */ name) =>
    path.join(OUT_DIR, 'no-such-dir', name); // parent never exists → write throws
  // The call's own checks run first, as in a real run: a run places only once
  // every check and every scenario has run (D134, unit 7).
  const checks = { notMatch: '^Red :: ' };
  const messages = (/** @type {{ failures: { message: string }[] }} */ action) => action.failures.map((f) => f.message).join('\n');

  // Failing body resolves LAST: its own assertion must surface, not ENOENT.
  const a = new ChildRun().registerDir('manifestfail', 'red', { manifest: badPath('precedence-a.ndjson') })
    .run([checks, { match: '^Red :: passes$' }, { match: '^Red :: fails$' }]);
  assert.strictEqual(a.actions[1].failures.length, 0, 'the green scenario, resolving first, fails nothing');
  assert.match(messages(a.actions[2]), /red/, "the scenario reports ITS failure; the write failure defers to it");
  assert.doesNotMatch(messages(a.actions[2]), /ENOENT|no such file/i);

  // Green body resolves last: nothing outranks the write failure — loud.
  const b = new ChildRun().registerDir('manifestfail', 'red', { manifest: badPath('precedence-b.ndjson') })
    .run([checks, { match: '^Red :: fails$' }, { match: '^Red :: passes$' }]);
  assert.match(messages(b.actions[1]), /red/);
  assert.match(messages(b.actions[2]), /ENOENT|no such file/i, 'a green last scenario surfaces the write failure');
});

// One live claim per manifest path per process: a second call pointing a
// DIFFERENT feature dir at the same path is refused as a registered failing
// test (additive — its scenarios still run; only its manifest is withheld),
// while re-execution of the SAME call (vitest watch) re-claims freely.
test('manifest: a second call claiming the same path is refused; the first account is untouched', () => {
  const outFile = path.join(OUT_DIR, 'inproc-clobber.ndjson');
  fs.rmSync(outFile, { force: true });
  const REFUSAL = 'run manifest: one path per runFeatures call';
  const mixedOpts = { wip: [{ feature: 'mixed', scenarios: ['pending thing'] }], manifest: outFile };

  // Call 0 claims the path; call 1 points another dir at it; call 2 is the
  // same dir, path and call site again: the watch-mode shape.
  const res = new ChildRun()
    .registerDir('manifest', 'mixed', mixedOpts)
    .registerDir('manifestfail', 'red', { manifest: outFile })
    .registerDir('manifest', 'mixed', mixedOpts)
    // Run the FIRST call to completion, the refusal, and b's scenarios
    // (refusal is additive, they still execute); only a's account may land.
    .run([{ call: 0 }, { call: 1, only: [REFUSAL] }, { call: 1, skip: [REFUSAL] }]);
  assert.ok(res.calls[1].titles.includes(REFUSAL), 'the conflicting call registers the refusal test');
  assert.match(res.actions[1].failures[0]?.message ?? '', /already the manifest of the runFeatures call/);
  assert.strictEqual(res.calls[2].titles.includes(REFUSAL), false,
    're-execution of the same call re-claims its own path freely');
  const r = row('manifest', 'mixed.feature');
  assert.strictEqual(fs.readFileSync(outFile, 'utf8'), [
    '{"run-manifest":1}',
    r('passes', 'passed'),
    r('pending thing', 'unbound'),
    r('skipped one', 'skipped'),
    r('sweep 1 [1]', 'passed'),
    r('sweep 2 [2]', 'passed'),
    r('todo one', 'todo'),
  ].join('\n') + '\n');
});

// The sort order is CODE POINTS, pinned against JS's native UTF-16 code-unit
// comparison: U+FF3A (Ｚ) < U+1F600 (😀) by code point, but the emoji's lead
// surrogate D83D < FF3A by code unit — a naive `<` would flip these rows.
// Rust's str ordering is code-point order, so this is the parity contract.
test('manifest: rows sort by code point, not UTF-16 code unit', () => {
  const dir = path.join(OUT_DIR, 'features-astral');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'astral.feature'),
    'Feature: Astral\n'
    + '  Scenario: 😀 emoji title\n    Given ok\n'
    + '  Scenario: Ｚ fullwidth title\n    Given ok\n');
  const outFile = path.join(OUT_DIR, 'inproc-astral.ndjson');
  fs.rmSync(outFile, { force: true });
  const res = new ChildRun().registerDir(dir, 'astral', { manifest: outFile }).run();
  assert.deepStrictEqual(res.failures, []);
  // The feature dir sits INSIDE the manifest's directory, so the relative
  // rule yields a bare subpath — no ../ prefix, unlike `row` above.
  const file = 'features-astral/astral.feature';
  const rr = (/** @type {string} */ title, /** @type {string} */ status) =>
    JSON.stringify({ file, title, status });
  assert.strictEqual(fs.readFileSync(outFile, 'utf8'), [
    '{"run-manifest":1}',
    rr('Ｚ fullwidth title', 'passed'),
    rr('😀 emoji title', 'passed'),
  ].join('\n') + '\n');
});

test('manifest: a malformed manifest option throws a TypeError at load', () => {
  const dir = path.join(__dirname, '..', 'fixtures', 'features', 'good');
  const definers = { 'counter': () => {} };
  assert.throws(
    () => runFeatures(dir, definers, /** @type {any} */ ({ manifest: 42 })),
    /manifest must be a non-empty file path, got 42/);
  assert.throws(
    () => runFeatures(dir, definers, /** @type {any} */ ({ manifest: '' })),
    /manifest must be a non-empty file path/,
    "'' must not silently mean \"no manifest\"");
});
