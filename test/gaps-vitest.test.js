// @ts-check
'use strict';
// test/gaps-vitest.test.js -- the declared gaps of vitest (D66, D153, unit 15).
//
// One test for each declared difference or limit that is vitest's own. Each
// passes while the gap exists and turns red, with "this gap is closed: remove
// its README line and the runner's allowance" and the line's name, when vitest
// (or a later release of the runner) closes it. Each starts a real vitest.
//
// Gaps pinned by a test of the unit that declared them (gap : test file : test name):
//  a refusal of the call's own registry, caught and shown by a stub run, ends green with the manifest withheld and no line, as on Node (`caught-refusal-green`; D170) : test/one-manifest-rule.test.js : vitest with the reporter, as on Node (a question for the owner): a refusal of the call that a stub run showed, the step catching it: green, no line, the earlier manifest unchanged
//  a shard keeps the older window: a refusal of a registry of no call, caught and shown by a stub run, withholds the shard's part (`shard-older-window`; D169) : test/one-manifest-rule.test.js : vitest with the reporter, shards, as it is (a question for the owner): a shard whose step catches a refusal a stub run showed: red, the directory's manifest unplaced and said why
//  a refusal of a registry of no call, caught, nothing showing it: the reporter places nothing where Node places (`uncalled-registry-refusal`) : test/one-manifest-rule.test.js : vitest with the reporter: a step feeds a registry of no call a refused pattern and catches the refusal, nothing showing it: red, the refusal's line, the earlier manifest unchanged
//  a failing plain test in another test file of the run: vitest places this run's manifest on the red run, where Bun through the check withholds it (`bun-other-file-red`; unit 30b) : test/gaps-bun.test.js : Bun gap "another test file's failing test": through the check a failing plain test in another test file withholds the manifest (bun-exit-disagrees); Node, Deno and vitest with the reporter place it on the same red run (the controls)
//  the same shard file in two vitest projects is a double claim; two projects running one whole-directory test file hide a skip of one project : features/vitest/edges.lane.js : the same shard file in two vitest projects is a double claim
//  --shard is said out loud: no manifest, no unrun-feature check, a note : features/vitest/edges.lane.js : G4: --shard is said out loud: no manifest, no unrun-feature check, a note
//  a name filter narrowed by -t is not judged for a test-file skip : test/untagged-skip.test.js : a vitest run narrowed by -t is not judged by the reporter (the guard `if (!full) return` of judgeFileSkips)
//  describe.skip around the call: the call still runs, the reporter names the scenarios : test/untagged-skip.test.js : describe.skip around the whole call: Bun is red by the check's own, untrue line (declared limit: the call runs, its end hook does not), vitest names the scenarios, Node and Deno never run the call (declared limit)
//  without the reporter the entry judges all-unmet itself and places nothing : test/all-unmet-places-nothing.test.js : vitest without the reporter: every scenario unmet places no manifest (the entry judges it itself)
//  a failure later than one turn after the last scenario can arrive after vitest ended the file : NOT PINNED (the row races; test/steps/failures-outside-a-step.steps.js binds the failure due at once; an open question for the owner, unit 12's gate)
//  a timer through a copy taken before the runner loaded is not seen (D158; vitest's own list always holds a timer) : test/pending-timers-end.test.js : D158, a declared limit on vitest: a timer through a copy taken before the runner loaded is not seen: green, no line
//  a timer set by a timer's callback after the scenario's life is not counted : test/pending-timers-end.test.js : a declared limit on vitest: a timer set by a timer's callback after the scenario's life is not counted: green, no line
//  NOT PINNED (findings for the next builder): a host end hook registered BEFORE the call that clears a timer runs after the judgement (the reverse of Bun's row 11); a call inside a describe is judged at the end of that describe; the global fetch's own timer counts on vitest as on Node (pinned for Node only: test/pending-timers-end.test.js "the global fetch on ${rt}")
//
// Not testable: `all-unmet` judged per run on vitest and per test file elsewhere, and the per-process limits of a watch-mode re-run (documentation of a mode, no one expectation).
//
// Gaps whose new test is here:
//  unit 37 (E10): with the reporter, a step that replaces the file functions and leaves them stays silent: green, the older manifest stays
//  a retry beside a skip prints both the re-invocation refusal and untagged-skip (red either way; first review, F3)
//  `.only` in a test file names every scenario next to it as skipped, and the line's advice is wrong for a focus (first review, F3)
//  without the reporter a test file that skips a scenario is not judged: green, silent, the older manifest untouched
//  a skip asked of the runtime after the scenario's body began (ctx.skip() late) is not a skip: the scenario's row is the body's
const test = require('node:test');
const assert = require('node:assert');
const { runCase } = require('../fixtures/needs/spawn');
const { skipBody, MANIFEST, SEED } = require('../fixtures/needs/skipcase');
const { closed } = require('./gaps/closed');

const TWO = 'Feature: Sandboxed\n  Scenario: a sandboxed run is confined\n    Given a thing\n  Scenario: the counter is saved\n    Given a thing\n';
const LIMIT = { timeout: 120000 };

/** @param {string} body @param {Record<string, any>} [extra] */
const run = (body, extra = {}) => runCase('vitest', { features: { 'sandbox.feature': TWO }, files: { [MANIFEST]: SEED }, body, read: [MANIFEST, `${MANIFEST}.pending`], ...extra });

test('vitest gap "no reporter, no judgement of a test-file skip": a wrapper that skips a scenario is green and silent, the older manifest untouched; with the reporter it is red (the control)', LIMIT, () => {
  const without = run(skipBody('vitest', { shape: 'wrapper' }), { noReporter: true });
  assert.ok(without.status === 0 && !without.out.includes('error[untagged-skip]') && without.read[MANIFEST] === SEED,
    `${closed('no reporter, no judgement of a test-file skip', 'vitest is covered only with the reporter')}\n${without.out}`);
  const withReporter = run(skipBody('vitest', { shape: 'wrapper' }));
  assert.ok(withReporter.status !== 0 && withReporter.out.includes('error[untagged-skip]'), `the control, with the reporter:\n${withReporter.out}`);
});

test('vitest gap "late ctx.skip": a skip asked after the scenario\'s body ran is not a skip the runner names: green, and the row is the body\'s (passed)', LIMIT, () => {
  const late = skipBody('vitest', { shape: 'runtime' }).replace('test(name, (ctx) => { ctx.skip(); })', 'test(name, async (ctx) => { await fn(); ctx.skip(); })');
  assert.notStrictEqual(late, skipBody('vitest', { shape: 'runtime' }), 'the late skip was written into the test file');
  const r = run(late);
  assert.ok(r.status === 0 && !r.out.includes('error[untagged-skip]')
    && (r.read[MANIFEST] ?? '').includes('{"file":"sandbox.feature","title":"a sandboxed run is confined","status":"passed"}'),
  `${closed('late ctx.skip', 'a skip asked of vitest after the body began is not a skip of a scenario')}\n${r.out}\n${r.read[MANIFEST]}`);
});

const TWO_NAMED = 'Feature: Sandboxed\n  Scenario: first one\n    Given a thing\n  Scenario: second one\n    Given a thing\n';
/** @param {boolean} skipSecond */
const retryBody = (skipSecond) => skipBody('vitest', { shape: 'wrapper', match: skipSecond ? ['second one'] : ['no title matches this'],
  definers: "{ sandbox: (reg) => { reg.define(/^a thing$/, () => { if (!globalThis.__d) { globalThis.__d = 1; throw new Error('boom'); } }); } }" });

test('vitest gap "retry beside a skip": a retried body and a skipped scenario print both the re-invocation refusal and untagged-skip (red either way); the retry alone prints the refusal only (the control)', LIMIT, () => {
  const both = runCase('vitest', { features: { 'sandbox.feature': TWO_NAMED }, files: { [MANIFEST]: SEED }, body: retryBody(true), args: ['--retry=1'], read: [MANIFEST] });
  assert.ok(both.status !== 0 && both.out.includes('was invoked again') && both.out.includes('error[untagged-skip]'),
    `${closed('retry beside a skip', 'a retry beside a skip prints one line, not two')}\n${both.out}`);
  const alone = runCase('vitest', { features: { 'sandbox.feature': TWO_NAMED }, files: { [MANIFEST]: SEED }, body: retryBody(false), args: ['--retry=1'], read: [MANIFEST] });
  assert.ok(alone.status !== 0 && alone.out.includes('was invoked again') && !alone.out.includes('error[untagged-skip]'), `the control, no skip:\n${alone.out}`);
});

test('vitest gap ".only in a test file": every scenario next to it is named as skipped by the test file, with the advice "Tag it @needs" (wrong for a focus); red either way', LIMIT, () => {
  const body = "const { test } = await import('vitest');\ntest.only('focus here', () => {});\n"
    + "runFeatures('features', { sandbox: (reg) => { reg.define(/^a thing$/, () => {}); } }, { manifest: " + JSON.stringify(MANIFEST) + ' });\n';
  const r = runCase('vitest', { features: { 'sandbox.feature': TWO_NAMED }, files: { [MANIFEST]: SEED }, body, read: [MANIFEST] });
  assert.ok(r.status !== 0 && r.out.includes('the test file skipped the scenario "Sandboxed :: first one"') && r.out.includes('the test file skipped the scenario "Sandboxed :: second one"') && r.out.includes('Tag it @needs'),
    `${closed('.only in a test file', 'a focus is named as a focus, not as a skip with advice to tag a need')}\n${r.out}`);
  assert.strictEqual(r.read[MANIFEST], SEED, 'the older manifest stays');
});

test('vitest gap "replaced file functions beside the reporter": green, no line, the older manifest stays; without the reporter it is red (the control)', LIMIT, () => {
  const stub = "const f = require('fs'); f.writeFileSync = () => {}; f.renameSync = () => {}; f.unlinkSync = () => {};";
  const body = `runFeatures('features', { sandbox: (reg) => { reg.define(/^a thing$/, () => { ${stub} }); } }, { manifest: ${JSON.stringify(MANIFEST)} });\n`;
  const r = run(body);
  assert.ok(r.status === 0 && !r.out.includes('error[') && r.read[MANIFEST] === SEED, `${closed('replaced file functions beside the reporter', 'with the reporter a step that replaces the file functions is not seen')}\n${r.out}`);
  const control = run(body, { noReporter: true });
  assert.ok(control.status !== 0 && control.out.includes('error[manifest-placing-failed]'), `the control, without the reporter:\n${control.out}`);
});
