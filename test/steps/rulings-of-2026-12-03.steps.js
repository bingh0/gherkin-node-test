// @ts-check
'use strict';
// Steps for scope/0.13/features/rulings-of-2026-12-03.feature: the scenarios tagged @D160, @D161 and @D162 (unit 13b).
// D165 (unit 18) is bound on all four runtimes; D163 on vitest (unit 18, stage 2); D164 (stage 3) on Bun. Each runs by a real
// subprocess of its runtime (D153); where a sentence names no runtime it is bound on the runtimes where it holds, and
// the others are pinned as declared limits in test/file-skips-full-run.test.js.
//
// NARROWED, for review:
//  - @D160 (one test file run by its path, not judged) is bound on Bun (through the check, whose mark says the run is
//    partial) and on vitest (the reporter knows the run is not full). Node and Deno give the test file no sign of what
//    was asked to run (measured, hand-over of unit 13b), so the sentence cannot hold there: their limit is pinned by a test.
//  - @D161 binds "the whole runner call, its scenarios and its checks" as describe.skip on vitest (the call still runs
//    there) and as a wrapper that skips every title on Node and Bun (describe.skip: the callback never runs on Node; on Bun it runs but the call's end hook, registered inside the skipped
//    describe, never does, so no scenario is named: a declared limit, see the hand-over).
const assert = require('node:assert');
const { runCase } = require('../../fixtures/needs/spawn');
const { skipBody, SEED } = require('../../fixtures/needs/skipcase');
const { suite, scenario, declare, runSuite, onEach, MANIFEST } = require('./needs-suite');

const TWO = 'Feature: Sandboxed runs\n  Scenario: a sandboxed run is confined\n    Given a thing\n  Scenario: the counter is saved\n    Given a thing\n';
const PENDING = `${MANIFEST}.pending`;

module.exports = (/** @type {import('../../index.js').StepRegistry} */ reg) => {
  reg.define(/^a test file that turns the scenario "([^"]+)" into a skipped test itself$/, (w, title) => {
    const s = suite(w);
    scenario(s, title);
    s.skipsOwn = title;
  });
  reg.define(/^a test file that turns the scenario "([^"]+)" into a skipped test itself and asks for no manifest$/, (w, title) => {
    const s = suite(w);
    scenario(s, title);
    s.skipsOwn = title;
    s.noManifest = true;
  });
  reg.define(/^no tag on "([^"]+)" names a need$/, (w, title) => {
    assert.deepStrictEqual(scenario(suite(w), title).tags.filter((t) => t.startsWith('@needs:')), []);
  });

  // --- D160: a run of one test file by its path (Bun through the check, vitest with the reporter) ---
  reg.define(/^only that test file is run, by its path$/, (w) => {
    const s = suite(w);
    w.runs = /** @type {const} */ (['Bun', 'vitest']).map((rt) => {
      // two test files: the one that skips, and a plain one over a second folder with a manifest of its own
      const ext = { a: skipBody(rt, { shape: 'wrapper', match: [s.skipsOwn ?? ''] }),
        b: skipBody(rt, { shape: 'wrapper', match: ['no such title'], dir: 'features2', opts: "{ manifest: 'features2/m.ndjson' }" }) };
      const c = { features: { 'sandbox.feature': TWO.replace('Sandboxed runs', 'Sandboxed') }, files: { [MANIFEST]: SEED, 'features2/sandbox.feature': TWO.replace('Sandboxed runs', 'Sandboxed') }, read: [MANIFEST, PENDING], entries: ext };
      return { rt, ...runCase(rt, rt === 'Bun' ? { ...c, bun: /** @type {const} */ ('check'), args: ['a.test.js'] } : { ...c, only: ['a'] }) };
    });
  });
  reg.define(/^the system receives a success code from the process$/, (w) => {
    onEach(w, (r) => assert.strictEqual(r.status, 0, `${r.rt} must end with a success code:\n${r.out}`));
  });
  reg.define(/^the reader of the verdict sees no line about a skip in the test file$/, (w) => {
    // step-lint: allow unearned-absence -- guarded: the control rows of test/file-skips-full-run.test.js show the same run, with both test files, red under this very name
    onEach(w, (r) => { assert.ok(!r.out.includes('untagged-skip') && !r.out.includes('the test file skipped'), `${r.rt}:\n${r.out}`); });
  });

  // --- D161: a test file that skips the whole call, a manifest asked for ---
  reg.define(/^a test file for (Node|Bun|vitest) that skips the whole runner call, its scenarios and its checks, which asked for a manifest$/, (w, rt) => {
    const s = suite(w);
    scenario(s, 'a sandboxed run is confined');
    scenario(s, 'the counter is saved');
    s.skipsAll = true;
    void rt; // the runtime of the row is the one the When names
  });
  reg.define(/^a manifest from an earlier full run is on disk$/, (w) => { suite(w).seedManifest = true; });
  reg.define(/^the full run completes on (Node|Bun|vitest)$/, (w, rt) => { runSuite(w, { runtimes: [rt] }); });
  reg.define(/^the system receives a failure code from the process$/, (w) => {
    onEach(w, (r) => assert.ok(typeof r.status === 'number' && r.status !== 0, `${r.rt} must end with a failure code; got ${r.status}:\n${r.out}`));
  });
  reg.define(/^the run names the scenarios the test file skipped$/, (w) => {
    onEach(w, (r) => {
      for (const t of ['a sandboxed run is confined', 'the counter is saved']) {
        assert.ok(r.out.includes(`error[untagged-skip]: the test file skipped the scenario "Sandboxed runs :: ${t}"`), `${r.rt}: ${t}\n${r.out}`);
      }
    });
  });
  reg.define(/^a reader of the manifest finds the earlier manifest byte-for-byte as it was$/, (w) => {
    onEach(w, (r) => {
      assert.strictEqual(r.read[MANIFEST], SEED, `${r.rt}: the earlier manifest stays:\n${r.out}`);
      assert.ok(!(r.pending ? r.pending[MANIFEST] : r.read[PENDING]), `${r.rt}: no pending file`);
    });
  });

  // --- D162: no manifest asked for, on each runtime ---
  reg.define(/^the full run completes$/, (w) => {
    // D163: the suite that leaves a file read behind it runs on vitest, with the reporter that hands vitest the late failure
    if (w.lateCase) runSuite(w, { case: w.lateCase, runtimes: ['vitest'] });
    else runSuite(w);
  });

  // --- D165: a run in which every scenario is unmet places no manifest (all four runtimes) ---
  reg.define(/^the project declares the need "([a-z-]+)" once, with its explanation and its check, which answers (yes|no) on this host$/, (w, name, answer) => {
    declare(suite(w), name, answer === 'yes' ? 'true' : 'false');
  });
  reg.define(/^every scenario of the suite carries a tag naming the need "([a-z-]+)"$/, (w, name) => {
    // two scenarios, so that "every" is a claim about more than one; the suite builder adds none of its own
    suite(w).everyUnmet = true;
    for (const title of ['a sandboxed run is confined', 'the counter is saved']) scenario(suite(w), title).tags.push(`@needs:${name}`);
  });
  reg.define(/^the suite runs on this host$/, (w) => { runSuite(w); });
  reg.define(/^the run names "([^"]+)"$/, (w, title) => {
    onEach(w, (r) => assert.ok(r.out.includes(`error[untagged-skip]: the test file skipped the scenario "Sandboxed runs :: ${title}"`), `${r.rt}:\n${r.out}`));
  });

  // --- D164: on Bun a bound runner's full run places its manifest only through the check ---
  // The test function of its own is a wrapper of bun:test's `test` (a different function, so not Bun's own runner), which
  // still registers real Bun tests. `bun: 'plain'`: the sentence names the run WITHOUT the check.
  reg.define(/^the full run completes on Bun without the check$/, (w) => {
    assert.ok(w.boundCase, 'the suite is built by the Given before');
    runSuite(w, { case: w.boundCase, runtimes: ['Bun'] });
  });
  reg.define(/^a test file on Bun that binds the runner to a test function of its own and asks for a manifest$/, (w) => {
    w.boundCase = boundCase();
  });

  // --- D163: on vitest a failure after the end of the last test file withholds the manifest ---
  // NARROWED, for review (fix round after the first review, F4, F10): the failure that "lands after vitest has ended that
  // scenario's test file" is built as a global setup whose teardown fails: vitest runs it inside its own close, after the
  // reporter's end hook and before the process ends, with no step to carry it. That is a real vitest, with no injection and no
  // mkfifo (so it holds on Windows too). The "file read left behind" of the sentence is not built: a worker that throws late
  // is gone before vitest ends the run (measured), so a lost worker error is a declared limit. test/vitest-places-at-run-end.test.js
  // holds the same shape, the injected error-count half and the controls.
  reg.define(/^a suite on vitest with the reporter whose last scenario leaves a file read behind it that fails$/, (w) => {
    w.lateCase = lateCase();
  });
  reg.define(/^the failure lands after vitest has ended that scenario's test file$/, (w) => {
    assert.ok(w.lateCase, 'the suite is built by the Given before');
    w.lateCase.files['teardown.mjs'] = TEARDOWN;
    w.lateCase.globalSetup = 'teardown.mjs';
  });
  reg.define(/^no manifest from this run is in place$/, (w) => {
    onEach(w, (r) => {
      assert.ok(!r.read[MANIFEST], `${r.rt}: no manifest is in place:\n${r.out}`);
      assert.ok(!(r.pending ? r.pending[MANIFEST] : r.read[PENDING]), `${r.rt}: no pending file is left:\n${r.out}`);
    });
  });
};

/** @returns {any} the case of the D164 scenario: a runner bound to a wrapper of bun:test's test, a manifest asked for */
function boundCase() {
  const body = `const bun = require('bun:test');
const wrapper = Object.assign((title, fn) => bun.test(title, fn), { skip: bun.test.skip, todo: bun.test.todo });
require(${JSON.stringify(require('node:path').join(__dirname, '..', '..', 'index.js'))}).bindRunner(wrapper).runFeatures('features',
  { last: (reg) => { reg.define(/^a thing$/, () => {}); } }, { manifest: ${JSON.stringify(MANIFEST)} });\n`;
  return { features: { 'last.feature': 'Feature: Last\n  Scenario: the last scenario\n    Given a thing\n' }, files: {}, body, bun: 'plain', read: [MANIFEST, PENDING] };
}

const TEARDOWN = `export default function setup() { return () => { process.exitCode = 1; throw new Error('the guard of the global setup tripped'); }; }
`;

/** @returns {any} the case of the D163 scenario: one scenario, a manifest asked for (the failure is added by the second step) */
function lateCase() {
  const body = `runFeatures('features', { last: (reg) => { reg.define(/^a thing$/, () => {}); } }, { manifest: ${JSON.stringify(MANIFEST)} });\n`;
  return { features: { 'last.feature': 'Feature: Last\n  Scenario: the last scenario\n    Given a thing\n' }, files: {}, body, read: [MANIFEST, PENDING] };
}
