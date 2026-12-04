// @ts-check
'use strict';
// Steps for scope/0.13/features/pending-timers-that-count.feature (unit 10:
// D155, D156, D157). Each scenario spawns a real process of the runtime its
// row names over fixtures/pending/ (fixtures/pending/spawn.js), one binding
// per runtime (D153); "vitest" runs vitest with and without the runner's
// reporter. The @D158 outline is not bound: the second witness was not kept
// (see the hand-over of unit 10) and the outline stays in the debt register.
//
// "The system receives a code" is read from the status the spawned process
// returns; "the reader of the verdict sees" from its output; "a reader of the
// manifest finds" from the file on disk after the process ended.
const assert = require('node:assert');
const { runRows, pendingLines } = require('../../fixtures/pending/spawn');
const { EARLIER } = require('../../fixtures/outside/spawn');

/** The runtimes a row's name stands for. */
const RUNTIMES = /** @type {Record<string, string[]>} */ ({
  Node: ['Node'],
  'Node told to end at once': ['Node (force exit)'],
  Deno: ['Deno'],
  Bun: ['Bun'],
  vitest: ['vitest', 'vitest+reporter'],
});

const UNSEEN = 'the test file ended with timers still pending, and their failures cannot be seen.';
const LEFT = 'timers were still pending when the scenarios ended, and the run left work behind.';
const RED = 'The run is red because a timer was still pending when the test file ended';

/** The kinds of time limit D157 names, as the fixture's TIMER_HOW. */
const LIMITS = /** @type {Record<string, string>} */ ({
  'the time limit of an abort signal': 'abort',
  'the time limit of a socket': 'socket',
  'the time limit of a child process': 'child',
});

/** The one pending-timer line of a run. @param {any} r */
function oneLine(r) {
  const lines = pendingLines(r);
  assert.strictEqual(lines.length, 1, `${r.rt}: ${r.out}`);
  return lines[0];
}

/** @param {import('../../index.js').StepRegistry} reg */
module.exports = (reg) => {
  reg.define(/^a manifest from an earlier full run is on disk$/, (w) => { w.earlier = true; });
  reg.define(/^every scenario of the test file passes$/, () => {
    // The fixture's two scenarios pass; what a row adds is a timer.
  });
  reg.define(/^a step of "the counter is saved" sets a timer to fire after 60 seconds$/, (w) => {
    w.env = { TIMER_IN: 'saved' };
  });
  reg.define(/^a step of "the counter is saved" sets a timer that keeps the process alive and fires after 2 seconds without failing$/, (w) => {
    w.env = { TIMER_IN: 'saved', TIMER_MS: '2000' };
  });
  reg.define(/^a step of "the counter is saved" sets a timer to fire after 60 seconds and tells the runtime not to keep the process alive for it$/, (w) => {
    w.env = { TIMER_IN: 'saved', TIMER_UNREF: '1' };
  });
  reg.define(new RegExp(`^a step of "the counter is saved" sets (${Object.keys(LIMITS).join('|')}) of 60 seconds on work that finishes at once$`), (w, limit) => {
    w.env = { TIMER_IN: 'saved', TIMER_HOW: LIMITS[limit] };
  });
  reg.define(new RegExp(`^the test file ends on (${Object.keys(RUNTIMES).join('|')})$`), (w, runtime) => {
    // The D155 scenario of Node waits for its own 2 s timer: kept as written.
    w.results = runRows(RUNTIMES[runtime], w.env, { name: `count-${w.env.TIMER_HOW ?? 'timer'}`, earlier: !!w.earlier, keepMs: true });
  });
  reg.define(/^the system receives a failure code from the process$/, (w) => {
    for (const r of w.results) assert.notStrictEqual(r.status, 0, `${r.rt} ended with success: ${r.out}`);
  });
  reg.define(/^the system receives a success code from the process$/, (w) => {
    for (const r of w.results) assert.strictEqual(r.status, 0, `${r.rt}: ${r.out}`);
  });
  reg.define(/^a reader of the manifest finds the earlier manifest unchanged, with no row of this run in it$/, (w) => {
    for (const r of w.results) assert.strictEqual(r.manifestText, EARLIER, `${r.rt}: ${r.out}`);
  });
  reg.define(/^a reader of the manifest finds the manifest of this run in place$/, (w) => {
    for (const r of w.results) {
      assert.match(r.manifestText ?? '', /^\{"run-manifest":1\}\n/, `${r.rt}: ${r.out}`);
      assert.match(r.manifestText ?? '', /"title":"the counter is shown","status":"passed"/, `${r.rt}: ${r.out}`);
    }
  });
  reg.define(/^the reader of the verdict sees one report line saying timers are still pending and their failures cannot be seen$/, (w) => {
    for (const r of w.results) assert.ok(oneLine(r).includes(UNSEEN), `${r.rt}: ${oneLine(r)}`);
  });
  reg.define(/^the reader of the verdict sees one report line saying timers were still pending when the scenarios ended and the run left work behind$/, (w) => {
    for (const r of w.results) {
      assert.ok(oneLine(r).includes(LEFT), `${r.rt}: ${oneLine(r)}`);
      // The runner does not wait and does not cut short: Node's own waiting ran the timer.
      assert.match(r.out, /FIXTURE: the timer fired/, r.rt);
    }
  });
  reg.define(/^that line never says that their failures cannot be seen$/, (w) => {
    // step-lint: allow unearned-absence -- the needle fires: the D155 outline of this feature asserts "cannot be seen" in the same line on the other runtimes
    for (const r of w.results) assert.doesNotMatch(oneLine(r), /cannot be seen/, r.rt);
  });
  reg.define(/^that line says "set while this scenario was running" and names "([^"]+)"$/, (w, title) => {
    for (const r of w.results) {
      assert.ok(oneLine(r).includes(`Set while this scenario was running: "Counter :: ${title}".`), `${r.rt}: ${oneLine(r)}`);
    }
  });
  reg.define(/^the reader of the verdict sees the run say it is red because a timer was still pending when the test file ended$/, (w) => {
    for (const r of w.results) assert.ok(oneLine(r).includes(RED), `${r.rt}: ${oneLine(r)}`);
  });
  reg.define(/^the reader of the verdict sees no line about pending timers$/, (w) => {
    for (const r of w.results) assert.deepStrictEqual(pendingLines(r), [], r.rt);
  });
};
