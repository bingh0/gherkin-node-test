// @ts-check
'use strict';
// test/gaps-deno.test.js -- the declared gaps of Deno (D66, D153, unit 15).
//
// One test for each declared difference or limit that is Deno's own. Each
// passes while the gap exists and turns red, with "this gap is closed: remove
// its README line and the runner's allowance" and the line's name, when Deno
// (or a later release of the runner) closes it. Each starts a real Deno.
//
// Gaps pinned by a test of the unit that declared them (gap : test file : test name):
//  a refusal of the call's own registry, caught and shown by a stub run, ends green with the manifest withheld and no line (`caught-refusal-green`; D170) : test/one-manifest-rule.test.js : Deno, as it is (a question for the owner): the same project ends green with no line, the earlier manifest unchanged
//  a failing plain test in another test file of the run: Deno places this run's manifest on the red run, where Bun through the check withholds it (`bun-other-file-red`; unit 30b) : test/gaps-bun.test.js : Bun gap "another test file's failing test": through the check a failing plain test in another test file withholds the manifest (bun-exit-disagrees); Node, Deno and vitest with the reporter place it on the same red run (the controls)
//  a Node-kind worker's failure is not seen (D84, D124) : test/place-at-exit.test.js : Deno gap: a Node-kind worker's failure reaches no listener of the runner, even while its scenario runs: no failure-outside-step line; red from unreported-worker, the earlier manifest unchanged (unit 10)
//  work in flight when the test file ends (a child process): its failure comes after the placing (D154) : test/place-at-exit.test.js : Deno gap: a child process the last scenario leaves is still running when the test file ends: its failure is never seen, green, this run's manifest placed (a declared limit)
//  a rejection an end hook leaves unhandled comes after the placing : test/place-at-exit.test.js : D151 on Deno: an end hook leaves a rejection nobody handles: red, one line, this run's manifest placed (declared gap)
//  a failure in a user's unload listener registered after the runner's comes after the placing (D154) : test/place-at-exit.test.js : limit on Deno: a user's unload listener registered after the runner's fails after the placing: red, one line naming no manifest, this run's manifest placed
//  name filter not readable: a test file that skips every title is green with no manifest (D161) : test/file-skips-full-run.test.js : declared limit (Deno, D161): the filter cannot be read, so a test file that skips every title is green with no manifest
//  name filter not readable: a filter that keeps every check and leaves a scenario out is named as a skip : test/untagged-skip.test.js : declared limit: a Deno name filter is not readable, so a filter that keeps every check and leaves a scenario out is named as a skip
//  run of one test file by path judged for a test-file skip (D160) : test/file-skips-full-run.test.js : declared limit (D160): Node and Deno give the test file no sign of what the run was asked to run (measured: argv, execArgv and environment are the same for a path and for none), so a run of one test file by path is judged
//  describe.skip around the call registers nothing : test/file-skips-full-run.test.js : declared limit (D161): describe.skip around the call on Node and Deno never runs the call, so nothing can be named: green, no manifest
//  a worker of the browser kind that nobody listens to turns the run red (D84; the listened-to case needs preventDefault) : test/outside.test.js : D84 on Deno: a failing browser-kind worker nobody listens to turns the run red
//  a browser-kind worker the author listens to without marking the failure handled is red, unlike Node (D135) : test/outside.test.js : D135 on Deno: a worker the author listens to without marking the failure handled is red, and says how to mark it
//  a timer through a copy taken before the runner loaded is not seen (all four) : test/pending-timers-end.test.js : D158, a declared limit on Deno: a timer through a copy taken before the runner loaded is not seen: green, no line
//  a step starts a worker of the kind Deno cannot report on, through executeSteps : test/unreported-worker.test.js : executeSteps on Deno, a declared limit: a step starts a worker of the kind Deno cannot report on: green, no line
//
// Not testable: a rejection after the last test is cut to "Uncaught error from <file> FAILED" by Deno itself (red either way): a wording of Deno's, no behaviour to expect.
//
// Gaps whose new test is here:
//  --fail-fast names the scenarios it did not run as skipped by the test file (red either way; first review, F3)
//  a call with no manifest whose test file skips every title is green on Deno (second read, item 2; the older test of D162 runs Node and Bun only)
//  a static ESM import of node:timers is not counted; node:timers/promises is, when the runner loads first (second read, item 4: the first review's F4 had put the timer import before the runner's, D158's case)
//  an ESM import of node:timers is not shared with the CommonJS object, so a timer set through it is not counted
const test = require('node:test');
const assert = require('node:assert');
const { runCase } = require('../fixtures/needs/spawn');
const { skipBody } = require('../fixtures/needs/skipcase');
const { closed } = require('./gaps/closed');
const { runStaticEsm } = require('./gaps/esm-case');

const FEATURE = 'Feature: Sandboxed\n  Scenario: a sandboxed run is confined\n    Given a thing\n';
/** A test file whose step sets a timer through an import of `mod`, which still pends when the file ends. @param {string} mod @param {string} set */
const body = (mod, set) => `const defs = { sandbox: (reg) => { reg.define(/^a thing$/, async () => { const t = await import('${mod}'); ${set}; }); } };\n`
  + "const { test } = require('node:test');\nrunFeatures('features', defs);\n";

test('Deno gap "ESM import of node:timers": a timer set through it is not counted (green, no line); the same through node:timers/promises is (red, the control)', { timeout: 120000 }, () => {
  const through = runCase('Deno', { features: { 'sandbox.feature': FEATURE }, body: body('node:timers', 't.setTimeout(() => {}, 700)') });
  assert.ok(through.status === 0 && !through.out.includes('error[pending-timer]'),
    `${closed('ESM import of node:timers', 'a timer set through an ESM import of node:timers is not counted on Deno')}\n${through.out}`);
  const control = runCase('Deno', { features: { 'sandbox.feature': FEATURE }, body: body('node:timers/promises', 't.setTimeout(700).catch(() => {})') });
  assert.ok(control.status !== 0 && control.out.includes('error[pending-timer]'), `the control: node:timers/promises is seen on Deno:\n${control.out}`);
});

const TWO = 'Feature: Sandboxed\n  Scenario: first one\n    Given a thing\n  Scenario: second one\n    Given a thing\n';
const FAILS_ONCE = "const defs = { sandbox: (reg) => { reg.define(/^a thing$/, () => { if (!globalThis.__d) { globalThis.__d = 1; throw new Error('boom'); } }); } };\n"
  + "runFeatures('features', defs, { manifest: 'features/run-manifest.ndjson' });\n";

test('Deno gap "--fail-fast": the scenario it did not run is named as skipped by the test file (red either way); without the flag nothing is named (the control)', { timeout: 120000 }, () => {
  const ff = runCase('Deno', { features: { 'sandbox.feature': TWO }, body: FAILS_ONCE, args: ['--fail-fast'] });
  assert.ok(ff.status !== 0 && ff.out.includes('error[untagged-skip]') && ff.out.includes('"Sandboxed :: second one"'),
    `${closed('--fail-fast', 'Deno --fail-fast names the scenarios it did not run as skipped by the test file')}\n${ff.out}`);
  const control = runCase('Deno', { features: { 'sandbox.feature': TWO }, body: FAILS_ONCE });
  assert.ok(control.status !== 0 && !control.out.includes('error[untagged-skip]'), `the control, without --fail-fast:\n${control.out}`);
});

// Second read, item 2: the first review's measurement put the timer import before the runner's, which is D158's case
// (a copy taken before the runner loaded), not the usual layout. Measured with the runner loaded first: Deno does
// count a static node:timers/promises, and does not count a static node:timers.
test('Deno gap "static ESM import of node:timers": a timer set through it is not counted (green, no line); the same file on Node is (red, the control)', { timeout: 120000 }, () => {
  const deno = runStaticEsm('Deno', 'node:timers');
  assert.ok(deno.status === 0 && !deno.counted,
    `${closed('static ESM import of node:timers', 'a timer set through a static ESM import of node:timers is not counted on Deno')}\n${deno.out}`);
  const node = runStaticEsm('Node', 'node:timers');
  assert.ok(node.status !== 0 && node.counted, `the control: the same file on Node:\n${node.out}`);
});

test('Deno: a static import of node:timers/promises is counted when the runner is loaded first, and not when it is taken before (D158)', { timeout: 120000 }, () => {
  const first = runStaticEsm('Deno', 'node:timers/promises');
  assert.ok(first.status !== 0 && first.counted,
    `${closed('ESM import of node:timers/promises', 'the README names only node:timers for Deno: a static node:timers/promises is counted when the runner loads first')}\n${first.out}`);
  const before = runStaticEsm('Deno', 'node:timers/promises', 'import-first');
  assert.ok(before.status === 0 && !before.counted,
    `${closed('timer module taken before the runner (D158)', 'a timer through a copy taken before the runner loaded is not seen')}\n${before.out}`);
});

// Second read, item 2: the header named a test of D162 that runs Node and Bun only. This test starts Deno.
// A call with no manifest whose test file skips every title is green (it cannot be told from a stub that
// runs nothing). The control: the same call with one title skipped is red by untagged-skip.
const TWO_TITLES = 'Feature: Sandboxed\n  Scenario: a sandboxed run is confined\n    Given a thing\n  Scenario: the counter is saved\n    Given a thing\n';
test('Deno gap "no manifest, every title skipped": green, nothing named; one title skipped is red by untagged-skip (the control)', { timeout: 120000 }, () => {
  const deno = (/** @type {string[]} */ match) => runCase('Deno', { features: { 'sandbox.feature': TWO_TITLES }, files: {}, read: [], body: skipBody('Deno', { shape: 'wrapper', match, opts: '{}' }) });
  const control = deno(['a sandboxed run is confined']);
  assert.ok(control.status !== 0 && control.out.includes('untagged-skip'), `the control:\n${control.out}`);
  const every = deno(['']);
  assert.ok(every.status === 0 && !every.out.includes('untagged-skip'),
    `${closed('no manifest, every title skipped', 'a call with no manifest whose test file skips every title is green on Deno')}\n${every.out}`);
});
