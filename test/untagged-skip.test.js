// @ts-check
'use strict';
// Unit 13 (D39, D110, D111): a scenario the TEST FILE skips, with no need tag,
// turns a full run red under the name `untagged-skip`. Each row builds a small
// suite from code in a folder of its own (fixtures/needs/spawn.js and
// skipcase.js) and runs it on Node, Bun, Deno and vitest (with the reporter).
// The Rust runner has no way to skip a scenario from a test file (D110).
const test = require('node:test');
const assert = require('node:assert');
const { runCase, RUNTIMES } = require('../fixtures/needs/spawn');
const { skipBody, MANIFEST, SEED } = require('../fixtures/needs/skipcase');

const LIMIT = { timeout: 280000 };
const TWO = 'Feature: Sandboxed\n  Scenario: a sandboxed run is confined\n    Given a thing\n  Scenario: the counter is saved\n    Given a thing\n';
const WORDS = 'the test file skipped the scenario "Sandboxed :: a sandboxed run is confined", and no need tag on it names a need this host lacks. '
  + 'Tag it @needs:<name> and declare that need, in place of the skip in the test file.';
const PLACE = 'features/sandbox.feature:2: error[untagged-skip]: ';

/** @param {any} r the pending file of the manifest, wherever the case reads it */
const pendingOf = (r) => (r.pending ? r.pending[MANIFEST] : r.read[`${MANIFEST}.pending`]);

/** @param {import('../fixtures/needs/spawn').Runtime} rt @param {any} how @param {Record<string, string>} [features] @param {Record<string, string>} [files] */
function run(rt, how, features = { 'sandbox.feature': TWO }, files = {}) {
  return runCase(rt, {
    features, files: { [MANIFEST]: SEED, ...files }, body: skipBody(rt, how), read: [MANIFEST, `${MANIFEST}.pending`],
  });
}

/** run() with more of the case: `extra` is `args`, `bun`, and so on. @param {import('../fixtures/needs/spawn').Runtime} rt @param {any} how @param {Record<string, any>} extra */
function runWith(rt, how, extra) {
  return runCase(rt, {
    features: { 'sandbox.feature': TWO }, files: { [MANIFEST]: SEED }, body: skipBody(rt, how), read: [MANIFEST, `${MANIFEST}.pending`], ...extra,
  });
}

/** @param {string} what @param {any} r */
function redAndUntouched(what, r) {
  assert.ok(r.status !== 0 && r.status !== null, `${what} must be red:\n${r.out}`);
  assert.strictEqual(r.read[MANIFEST], SEED, `${what}: the older manifest stays byte for byte`);
  assert.ok(!pendingOf(r), `${what}: no pending file is left: ${pendingOf(r)}`);
}

for (const shape of /** @type {const} */ (['wrapper', 'runtime'])) {
  test(`a scenario the test file skips (${shape}) is red, named at its place, with no manifest written and the older one kept, on each runtime`, LIMIT, () => {
    for (const rt of RUNTIMES) {
      const r = run(rt, { shape });
      redAndUntouched(`${rt} ${shape}`, r);
      assert.ok(r.out.includes(`${PLACE}${WORDS}`), `${rt} ${shape} must say the refusal at the scenario's line:\n${r.out}`);
      assert.strictEqual((r.out.match(/error\[untagged-skip\]/g) ?? []).length, 1, `${rt}: said once:\n${r.out}`);
    }
  });
}

test('a try around the call changes nothing: the run is red on each runtime', LIMIT, () => {
  for (const rt of RUNTIMES) {
    const r = run(rt, { shape: 'wrapper', catches: true });
    redAndUntouched(rt, r);
    assert.ok(r.out.includes(`${PLACE}${WORDS}`), `${rt}:\n${r.out}`);
  }
});

test('every scenario skipped by the test file is named, the runner\'s own checks still running', LIMIT, () => {
  const features = { 'sandbox.feature': `${TWO}  Scenario: the counter is shown\n    Given a thing\n` };
  for (const rt of RUNTIMES) {
    const r = run(rt, { shape: 'wrapper', match: ['a sandboxed run is confined', 'the counter is saved', 'the counter is shown'] }, features);
    redAndUntouched(rt, r);
    for (const [line, title] of [[2, 'a sandboxed run is confined'], [4, 'the counter is saved'], [6, 'the counter is shown']]) {
      assert.ok(r.out.includes(`features/sandbox.feature:${line}: error[untagged-skip]: the test file skipped the scenario "Sandboxed :: ${title}"`), `${rt} ${title}:\n${r.out}`);
    }
  }
});

test('a run in which the test file skips nothing places its manifest (the control of every row above)', LIMIT, () => {
  for (const rt of RUNTIMES) {
    const r = run(rt, { shape: 'wrapper', match: ['no such title'] });
    assert.strictEqual(r.status, 0, `${rt}:\n${r.out}`);
    assert.ok(r.read[MANIFEST] && r.read[MANIFEST] !== SEED && r.read[MANIFEST].includes('"status":"passed"'), `${rt} places a manifest:\n${r.out}`);
    assert.ok(!r.out.includes('untagged-skip'), `${rt}:\n${r.out}`);
  }
});

test('the runner\'s own checks of that test file still run: a sentence with no step code is named beside untagged-skip', LIMIT, () => {
  const features = { 'sandbox.feature': TWO, 'glow.feature': 'Feature: Glow\n  Scenario: the counter is lit\n    Given the counter glows\n' };
  const definers = "{ sandbox: (reg) => { reg.define(/^a thing$/, () => {}); }, glow: () => {} }";
  for (const rt of RUNTIMES) {
    const r = run(rt, { shape: 'wrapper', definers }, features);
    redAndUntouched(rt, r);
    assert.ok(r.out.includes(`${PLACE}${WORDS}`), `${rt}:\n${r.out}`);
    assert.match(r.out, /unbound steps would register as TODO[^]*the counter glows/, `${rt} names the sentence with no step code:\n${r.out}`);
  }
});

test('a scenario tagged @skip, or one this host cannot run, never trips it, alone or beside a scenario the test file skips', LIMIT, () => {
  const features = { 'sandbox.feature': 'Feature: Sandboxed\n  @skip\n  Scenario: a reset is skipped\n    Given a thing\n  @needs:sandbox\n  Scenario: a sandboxed run is confined\n    Given a thing\n  Scenario: the counter is saved\n    Given a thing\n  Scenario: the counter is shown\n    Given a thing\n' };
  const needs = { 'needs.js': `'use strict';\nconst { need } = require(${JSON.stringify(require('node:path').join(__dirname, '..', 'index.js'))});\nmodule.exports = [need('sandbox', 'These scenarios start a sandbox, and this host cannot make one.', () => false)];\n` };
  const opts = `{ needs: require('./needs.js'), manifest: ${JSON.stringify(MANIFEST)} }`;
  for (const rt of RUNTIMES) {
    // alone: the @skip and the unmet scenario, no skip of the test file's own: green, manifest placed
    const alone = run(rt, { shape: 'wrapper', match: ['no such title'], opts }, features, needs);
    assert.strictEqual(alone.status, 0, `${rt}:\n${alone.out}`);
    assert.ok(!alone.out.includes('untagged-skip'), `${rt}:\n${alone.out}`);
    // beside a skip of the test file's: only that one is named
    const both = run(rt, { shape: 'wrapper', match: ['the counter is shown'], opts }, features, needs);
    redAndUntouched(rt, both);
    assert.strictEqual((both.out.match(/error\[untagged-skip\]/g) ?? []).length, 1, `${rt}:\n${both.out}`);
    assert.ok(both.out.includes('the test file skipped the scenario "Sandboxed :: the counter is shown"'), `${rt}:\n${both.out}`);
    assert.ok(!/skipped the scenario "Sandboxed :: (a reset is skipped|a sandboxed run is confined)"/.test(both.out), `${rt}:\n${both.out}`);
  }
});

test('a need tag the host HAS does not excuse a skip the test file made (the narrowest reading, marked for the owner)', LIMIT, () => {
  const features = { 'sandbox.feature': 'Feature: Sandboxed\n  @needs:sandbox\n  Scenario: a sandboxed run is confined\n    Given a thing\n  Scenario: the counter is saved\n    Given a thing\n' };
  const needs = { 'needs.js': `'use strict';\nconst { need } = require(${JSON.stringify(require('node:path').join(__dirname, '..', 'index.js'))});\nmodule.exports = [need('sandbox', 'These scenarios start a sandbox, and this host cannot make one.', () => true)];\n` };
  const opts = `{ needs: require('./needs.js'), manifest: ${JSON.stringify(MANIFEST)} }`;
  for (const rt of RUNTIMES) {
    const r = run(rt, { shape: 'wrapper', opts }, features, needs);
    redAndUntouched(rt, r);
    assert.ok(r.out.includes('features/sandbox.feature:3: error[untagged-skip]: the test file skipped the scenario "Sandboxed :: a sandboxed run is confined"'), `${rt}:\n${r.out}`);
  }
});

// describe.skip around the whole call (D161, unit 13b; the shape where the test file skips every title is in
// test/file-skips-full-run.test.js). On Node and Deno the callback never runs, so no call exists to judge: green, no
// manifest, a declared limit. Bun RUNS the callback (measured in the fix round after the first review: the tests of the
// call are registered and skipped), but the end hook of the call is registered inside the skipped describe and never
// runs, so no `untagged-skip` line is printed; the run is red only through the check's own line, whose reason ("something
// ended that file's run ...") is untrue here. A DECLARED LIMIT, pinned as it is; D161's Bun row asks the scenarios to be
// named, which this shape does not do (question for the owner). vitest runs the callback, so the reporter names the
// scenarios.
test('describe.skip around the whole call: Bun is red by the check\'s own, untrue line (declared limit: the call runs, its end hook does not), vitest names the scenarios, Node and Deno never run the call (declared limit)', LIMIT, () => {
  for (const rt of RUNTIMES) {
    const r = run(rt, { shape: 'describe' });
    assert.strictEqual(r.read[MANIFEST], SEED, `${rt}: the older manifest stays`);
    if (rt === 'Bun') {
      assert.ok(r.status !== 0 && /error\[unplaced-manifest\]/.test(r.out) && !r.out.includes('untagged-skip'), `Bun:\n${r.out}`);
    } else if (rt === 'vitest') {
      assert.ok(r.status !== 0 && r.out.includes('error[untagged-skip]'), `vitest:\n${r.out}`);
    } else {
      assert.strictEqual(r.status, 0, `${rt}:\n${r.out}`);
      assert.ok(!r.out.includes('untagged-skip'), `${rt}:\n${r.out}`);
    }
  }
});

test('a process that ends inside a scenario of a bound runner is not read as a scenario the test file skipped (the early exit stays its own case)', LIMIT, () => {
  const r = runCase('Node', { features: { 'sandbox.feature': TWO }, files: { [MANIFEST]: SEED }, read: [MANIFEST],
    body: skipBody('Node', { shape: 'wrapper', match: ['no such title'], definers: "{ sandbox: (reg) => { reg.define(/^a thing$/, () => { process.exit(0); }); } }" }) });
  assert.strictEqual(r.read[MANIFEST], SEED);
  assert.ok(!r.out.includes('untagged-skip'), r.out);
});

test('a lower-level entry point takes no manifest and judges no full run: runFeatureFile with a skipping runner is not red (declared limit)', LIMIT, () => {
  for (const rt of /** @type {const} */ (['Node'])) {
    const body = "const { test } = require('node:test');\nconst reg = new (require(" + JSON.stringify(require('node:path').join(__dirname, '..', 'index.js')) + ").StepRegistry)();\nreg.define(/^a thing$/, () => {});\nconst w = Object.assign((n, f) => test.skip(n, f), { skip: test.skip, todo: test.todo });\nrequire(" + JSON.stringify(require('node:path').join(__dirname, '..', 'index.js')) + ").bindRunner(w).runFeatureFile('features/sandbox.feature', reg);\n";
    const r = runCase(rt, { features: { 'sandbox.feature': TWO }, body, read: [] });
    assert.strictEqual(r.status, 0, `${rt}:\n${r.out}`);
    assert.ok(!r.out.includes('untagged-skip'), `${rt}:\n${r.out}`);
  }
});

// First review, F1 (D134: "a run that is not a full run ... is not touched by this"): a run that a name filter
// narrowed, in which every check of the call ran and the filter left some scenarios out, is not a scenario the test
// file skipped. The test file here skips one scenario by a wrapper and the filter leaves the other out; the filters
// keep the call's two check titles ("step definers ...", "... definitions ...").
const KEEP_CHECKS = 'definers|definitions|the counter is saved';
const FILTERED = { shape: /** @type {const} */ ('wrapper'), match: ['a sandboxed run is confined'] };

/** @param {string} what @param {any} r */
function greenAndUntouched(what, r) {
  assert.strictEqual(r.status, 0, `${what} must be green:\n${r.out}`);
  assert.ok(!r.out.includes('untagged-skip'), `${what} must not say untagged-skip:\n${r.out}`);
  assert.strictEqual(r.read[MANIFEST], SEED, `${what}: the older manifest stays`);
}

test('a Node run narrowed by a name pattern or a skip pattern is not read as a test-file skip (the control: the same file unfiltered is red)', LIMIT, () => {
  redAndUntouched('Node unfiltered', runWith('Node', FILTERED, {}));
  greenAndUntouched('Node --test-name-pattern', runWith('Node', { shape: 'wrapper', match: ['no such title'] }, { args: [`--test-name-pattern=${KEEP_CHECKS}`] }));
  greenAndUntouched('Node --test-skip-pattern', runWith('Node', { shape: 'wrapper', match: ['no such title'] }, { args: ['--test-skip-pattern=a sandboxed run is confined'] }));
  greenAndUntouched('Node --test-name-pattern beside a real skip', runWith('Node', FILTERED, { args: [`--test-name-pattern=${KEEP_CHECKS}`] }));
});

test('a Bun run the check says is partial (a name filter) is not read as a test-file skip', LIMIT, () => {
  redAndUntouched('Bun unfiltered', runWith('Bun', FILTERED, { bun: 'check' }));
  greenAndUntouched('Bun -t', runWith('Bun', FILTERED, { bun: 'check', args: ['-t', KEEP_CHECKS] }));
});

test('a vitest run narrowed by -t is not judged by the reporter (the guard `if (!full) return` of judgeFileSkips)', LIMIT, () => {
  redAndUntouched('vitest unfiltered', runWith('vitest', FILTERED, {}));
  greenAndUntouched('vitest -t', runWith('vitest', FILTERED, { args: ['-t', KEEP_CHECKS] }));
});

test('declared limit: a Deno name filter is not readable, so a filter that keeps every check and leaves a scenario out is named as a skip', LIMIT, () => {
  const r = runWith('Deno', { shape: 'wrapper', match: ['no such title'] }, { args: ['--filter', `/${KEEP_CHECKS}/`] });
  assert.ok(r.status !== 0 && r.out.includes('untagged-skip'), `Deno:\n${r.out}`);
});

// First review, F2: a process that ends by an explicit exit between two scenarios leaves the rest unrun; that is not
// a skip by the test file. Unit 33 (D175): on Node such a run with the code 0 is red by the early-exit line ("before
// every scenario had run"), still without naming the unrun scenarios as skipped; with a failure code the user's code
// decides and no line is added. Deno cannot tell a whole run from a selected one and is not judged: green (a declared
// limit, pinned in test/gaps-deno.test.js too).
test('a process that ends by an explicit exit between scenarios does not name the unrun scenarios as skipped by the test file; with the code 0 Node is red by early-exit and Deno stays green (declared limit)', LIMIT, () => {
  for (const [rt, fn] of /** @type {const} */ ([['Node', 'process.exit'], ['Deno', 'process.exit'], ['Deno', 'Deno.exit']])) {
    for (const code of [0, 3]) {
      const body = skipBody(rt, { shape: 'wrapper', match: ['no such title'], exitAfter: { match: 'confined', code, fn } });
      const r = runCase(rt, { features: { 'sandbox.feature': TWO }, files: { [MANIFEST]: SEED }, body, read: [MANIFEST] });
      assert.ok(!r.out.includes('untagged-skip'), `${rt} ${fn} ${code}:\n${r.out}`);
      // Under `node --test` the parent reports any failing child as 1, so code 3 is read as "not green".
      const cut = rt === 'Node' && code === 0;
      assert.ok(code === 0 && !cut ? r.status === 0 : r.status !== 0, `${rt} ${fn} ${code}: ${cut ? 'the cut run is red' : 'the user\'s exit decides green or red'}:\n${r.out}`);
      assert.strictEqual(r.out.includes('error[early-exit]: the process ended early, with code 0, before every scenario had run.'), cut, `${rt} ${fn} ${code}: the early-exit line only for the cut run on Node:\n${r.out}`);
      assert.strictEqual(r.read[MANIFEST], SEED, `${rt} ${fn} ${code}: the older manifest stays`);
    }
  }
});

// First review, F5 (M14, M15): a scenario that is a @todo debt, or one whose steps are ambiguous, is also wrapped, and
// when the test file skips it the line carries its place like any other.
test('a skipped @todo scenario and a skipped scenario with ambiguous steps are named at their lines', LIMIT, () => {
  const todo = runWith('Node', { shape: 'wrapper', definers: "{ sandbox: (reg) => { reg.define(/^a thing$/, () => { throw new Error('not yet'); }); } }" },
    { features: { 'sandbox.feature': 'Feature: Sandboxed\n  @todo\n  Scenario: a sandboxed run is confined\n    Given a thing\n  Scenario: the counter is saved\n    Given a thing\n' } });
  assert.ok(todo.out.includes('features/sandbox.feature:3: error[untagged-skip]: the test file skipped the scenario "Sandboxed :: a sandboxed run is confined"'), `@todo:\n${todo.out}`);
  const amb = runWith('Node', { shape: 'wrapper', definers: "{ sandbox: (reg) => { reg.define(/^a thing$/, () => {}); reg.define(/^a th.*$/, () => {}); } }" }, {});
  assert.ok(amb.out.includes('features/sandbox.feature:2: error[untagged-skip]: the test file skipped the scenario "Sandboxed :: a sandboxed run is confined"'), `ambiguous:\n${amb.out}`);
});

// First review, F5 (M3): a body invoked again (a runner that retries) poisons the manifest and is red under its own
// line; a scenario skipped beside it is not named on top of that.
test('a run poisoned by a re-invoked body says its own refusal and does not add untagged-skip', LIMIT, () => {
  const body = skipBody('Node', { shape: 'wrapper', match: ['the counter is saved'] })
    .replace('test(name, fn)', 'test(name, async () => { await fn(); await fn(); })');
  const r = runCase('Node', { features: { 'sandbox.feature': TWO }, files: { [MANIFEST]: SEED }, body, read: [MANIFEST] });
  assert.ok(r.status !== 0, r.out);
  assert.ok(r.out.includes('was invoked again'), r.out);
  assert.ok(!r.out.includes('untagged-skip'), r.out);
});

// Second read, 1.5 (a): Node's own --test-force-exit ends the child by calling the JS `process.exit` (code undefined)
// from inside its test runner. That is the run ending naturally, not a user's exit: the skip is still named.
test('a Node run ended by --test-force-exit still names the scenario the test file skipped', LIMIT, () => {
  const r = runWith('Node', FILTERED, { args: ['--test-force-exit'] });
  redAndUntouched('Node --test-force-exit', r);
  // Unit 33: and it is not read as a cut run (D175): the skip is named, no early-exit line is added.
  assert.ok(r.out.includes('error[untagged-skip]') && !r.out.includes('early-exit'), r.out);
});

// Second read, 2.1: on Bun, through the check, a test file that skips a scenario through a bound wrapper has no claim
// of its own (a wrapper is not Bun's own runner). Its failing end hook must not be read, in a project that also has a
// plain call, as stray work of another file: the run says `untagged-skip` once and nothing about `bun-exit-disagrees`.
test('Bun through the check: a skipping wrapper file beside a plain file adds no bun-exit-disagrees line', LIMIT, () => {
  const ok = (/** @type {string} */ k) => `{ ${k}: (r) => r.define(/^ok$/, () => {}) }`;
  const r = runCase('Bun', {
    bun: 'check',
    features: { 'a/a.feature': 'Feature: A\n  Scenario: a passes\n    Given ok\n', 'b/b.feature': 'Feature: B\n  Scenario: b passes\n    Given ok\n  Scenario: b skipped\n    Given ok\n' },
    entries: {
      a: `runFeatures('features/a', ${ok('a')}, { manifest: 'features/a/m.ndjson' });\n`,
      b: skipBody('Bun', { shape: 'wrapper', match: ['b skipped'], dir: 'features/b', definers: ok('b'), opts: "{ manifest: 'features/b/m.ndjson' }" }),
    },
    body: '',
  });
  assert.ok(r.status !== 0, r.out);
  assert.ok(r.out.includes('error[untagged-skip]: the test file skipped the scenario "B :: b skipped"'), r.out);
  assert.ok(!r.out.includes('bun-exit-disagrees'), `no second, wrong refusal:\n${r.out}`);
});

// Second read of unit 13b, 3.1: the same shape with the skipping wrapper file asking for NO manifest (D162). Its failing
// end hook must not be read as stray work either; the run says `untagged-skip` once, and no manifest is placed.
test('Bun through the check: a skipping wrapper file with no manifest beside a plain file adds no bun-exit-disagrees line', LIMIT, () => {
  const ok = (/** @type {string} */ k) => `{ ${k}: (r) => r.define(/^ok$/, () => {}) }`;
  const r = runCase('Bun', {
    bun: 'check',
    features: { 'a/a.feature': 'Feature: A\n  Scenario: a passes\n    Given ok\n', 'b/b.feature': 'Feature: B\n  Scenario: b passes\n    Given ok\n  Scenario: b skipped\n    Given ok\n' },
    entries: {
      a: `runFeatures('features/a', ${ok('a')}, { manifest: 'features/a/m.ndjson' });\n`,
      b: skipBody('Bun', { shape: 'wrapper', match: ['b skipped'], dir: 'features/b', definers: ok('b'), opts: '{}' }),
    },
    body: '',
    read: ['features/a/m.ndjson'],
  });
  assert.ok(r.status !== 0, r.out);
  assert.ok(r.out.includes('error[untagged-skip]: the test file skipped the scenario "B :: b skipped"'), r.out);
  assert.ok(!r.out.includes('bun-exit-disagrees'), `no second, wrong refusal:\n${r.out}`);
  assert.ok(!r.read['features/a/m.ndjson'], `a red run places no manifest:\n${r.out}`);
});

// Second read, 1.1 (a limit to declare, as Deno's): plain `bun test -t` (no check) cannot read its own filter, so a
// filter that keeps every check of the call and leaves a scenario out is named as a skip. (NAMES-PROPOSAL A6 says a
// `bun test -t` run stays green; it does, unless the filter also matches the call's check titles.)
test('declared limit: a plain bun test -t is not readable, so a filter that keeps every check and leaves a scenario out is named as a skip', LIMIT, () => {
  const r = runWith('Bun', { shape: 'wrapper', match: ['no such title'] }, { bun: 'plain', args: ['-t', KEEP_CHECKS] });
  assert.ok(r.status !== 0 && r.out.includes('untagged-skip'), `Bun plain -t:\n${r.out}`);
});

// Second read, 1.3 (declared then, owner question 7): a user's end hook that ends the process by an explicit exit hid a
// scenario the test file skipped. Unit 33 (D175) closes it on Node: the skipped scenario has no outcome when the
// process is ended, so the run is red by the early-exit line. DECIDED IN THE BUILD (unit 33), a question for the owner:
// only that line; the skipped scenario is not also named by `untagged-skip`.
test('D175 on Node: an explicit exit in a user end hook after a test-file skip is red by early-exit, the skip not named, the older manifest kept (the limit of unit 13 is closed)', LIMIT, () => {
  const body = "require('node:test').after(() => process.exit(0));\n" + skipBody('Node', FILTERED);
  const r = runCase('Node', { features: { 'sandbox.feature': TWO }, files: { [MANIFEST]: SEED }, body, read: [MANIFEST, `${MANIFEST}.pending`] });
  redAndUntouched('Node', r);
  assert.strictEqual((r.out.match(/error\[early-exit\]: the process ended early, with code 0, before every scenario had run\./g) ?? []).length, 1, r.out);
  assert.ok(!r.out.includes('untagged-skip'), r.out);
});
