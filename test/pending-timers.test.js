// @ts-check
'use strict';
// test/pending-timers.test.js -- the record of timers (unit 10, D107, D117,
// D155, D156): the runner notes each timer set while a scenario is alive and
// forgets it when it fires or is cleared, and its wrappers change no timer's
// behaviour. Every row runs in this process on the runtime that runs the
// file (node --test, bun test, deno test). No row leaves a timer pending: the
// timers that must stay pending at the end of a test file are planted in
// child processes (test/pending-timers-end.test.js).
const test = require('node:test');
const assert = require('node:assert');
const timers = require('node:timers');
const promises = require('node:timers/promises');
const util = require('node:util');
const { parseFeature, runFeature, StepRegistry, timerRecord } = require('../index');

const { state, inScenarioLife, timerPending } = timerRecord;
const isDeno = !!(/** @type {any} */ (globalThis).Deno);
const isBun = !!process.versions.bun;

/** The scenarios of the timers pending now that were set while a scenario was alive, as the record has them. */
const pendingNamed = () => [...state.record].filter((e) => e.scenario !== null && timerPending(state, e)).map((e) => e.scenario);
/** @param {number} ms */
const sleep = (ms) => new Promise((r) => { timers.setTimeout(r, ms); });

test('the global timer functions and those of node:timers are one wrapper each, with the real names', () => {
  assert.strictEqual(globalThis.setTimeout, timers.setTimeout);
  assert.strictEqual(globalThis.setInterval, timers.setInterval);
  assert.strictEqual(globalThis.clearTimeout, timers.clearTimeout);
  assert.strictEqual(globalThis.clearInterval, timers.clearInterval);
  assert.strictEqual(setTimeout.name, 'setTimeout');
  assert.strictEqual(setInterval.name, 'setInterval');
  // The real names: Deno calls its promise interval setIntervalAsync.
  assert.strictEqual(promises.setTimeout.name, 'setTimeout');
  assert.match(promises.setInterval.name, /^setInterval(Async)?$/);
});

test('setTimeout: the handle, the arguments, this, ref, unref, hasRef, refresh and the number behave as without the runner', async () => {
  /** @type {any[]} */
  const seen = [];
  const t = setTimeout(function (/** @type {any[]} */ ...args) { seen.push(args); }, 5, 'a', 2);
  assert.strictEqual(typeof t, 'object');
  assert.strictEqual(t.hasRef(), true);
  assert.strictEqual(t.unref(), t);
  assert.strictEqual(t.hasRef(), false);
  assert.strictEqual(t.ref(), t);
  assert.strictEqual(t.refresh(), t);
  assert.strictEqual(typeof +t, 'number');
  await sleep(30);
  assert.deepStrictEqual(seen, [['a', 2]]);
});

test('setTimeout and setInterval: cleared through either clear function, and through the number, they never fire', async () => {
  let fired = 0;
  clearInterval(setTimeout(() => { fired += 1; }, 1));
  clearTimeout(setInterval(() => { fired += 1; }, 1));
  const n = setTimeout(() => { fired += 1; }, 1);
  clearTimeout(/** @type {any} */ (+n));
  await sleep(20);
  assert.strictEqual(fired, 0);
});

test('setInterval: it repeats with its arguments until cleared', async () => {
  /** @type {any[]} */
  const seen = [];
  const i = setInterval((/** @type {any} */ x) => { seen.push(x); if (seen.length === 3) clearInterval(i); }, 1, 'x');
  await sleep(50);
  assert.deepStrictEqual(seen, ['x', 'x', 'x']);
});

test('timers/promises setTimeout and util.promisify(setTimeout): the value, and an abort rejects with the real AbortError', async () => {
  assert.strictEqual(await promises.setTimeout(1, 'v'), 'v');
  if (!isDeno) assert.strictEqual(await util.promisify(setTimeout)(1, 'w'), 'w');
  const ac = new AbortController();
  const p = promises.setTimeout(10000, 'never', { signal: ac.signal });
  ac.abort();
  await assert.rejects(p, (/** @type {any} */ e) => e.name === 'AbortError');
});

test('timers/promises setInterval: the iterator yields the value and ends on return()', async () => {
  const it = promises.setInterval(1, 'tick');
  assert.deepStrictEqual(await it.next(), { value: 'tick', done: false });
  assert.deepStrictEqual(await it.next(), { value: 'tick', done: false });
  // What the runtime's own iterator answers: Bun's return() answers {}.
  assert.deepStrictEqual(await it.return(undefined), isBun ? {} : { value: undefined, done: true });
  const ac = new AbortController();
  const aborted = promises.setInterval(10000, 'x', { signal: ac.signal });
  const next = aborted.next();
  ac.abort();
  await assert.rejects(next, (/** @type {any} */ e) => e.name === 'AbortError');
});

// Second read of unit 10, 5.3: the iterator inherits what the runtime's own
// iterator inherits, so `await using` (Symbol.asyncDispose of the async
// iterator prototype, which calls return()) works with the runner loaded.
test('timers/promises setInterval: the iterator keeps the runtime\'s own prototype chain: asyncDispose where the runtime gives it', async () => {
  const sym = /** @type {any} */ (Symbol).asyncDispose;
  // Node and Deno answer an async generator; Bun's iterator is its own object.
  const expected = sym === undefined ? 'undefined' : isBun ? null : typeof (async function* () {})()[sym];
  const it = /** @type {any} */ (promises.setInterval(1, 'tick'));
  if (expected !== null) assert.strictEqual(sym === undefined ? 'undefined' : typeof it[sym], expected);
  if (expected === 'function') {
    await it.next();
    await it[sym]();
    assert.deepStrictEqual(await it.next(), { value: undefined, done: true });
  } else await it.return();
});

// --- The record ----------------------------------------------------------------

test('a timer set while a scenario is alive is noted with that scenario and forgotten when it fires', async () => {
  await inScenarioLife('F :: fires', async () => { setTimeout(() => {}, 1); });
  assert.deepStrictEqual(pendingNamed(), ['F :: fires']);
  await sleep(20);
  assert.deepStrictEqual(pendingNamed(), []);
});

test('a timer cleared through either clear function or its number is forgotten; an interval stays until cleared', async () => {
  /** @type {any[]} */
  const made = [];
  await inScenarioLife('F :: clears', async () => {
    made.push(setTimeout(() => {}, 10000), setInterval(() => {}, 10000), setTimeout(() => {}, 10000));
  });
  assert.deepStrictEqual(pendingNamed(), ['F :: clears', 'F :: clears', 'F :: clears']);
  clearInterval(made[0]);
  clearTimeout(made[1]);
  clearTimeout(+made[2]);
  assert.deepStrictEqual(pendingNamed(), []);
});

// Review F4 of unit 10: the wrappers' own forget lines, read without the
// judgement (timerPending would drop an ended entry by the runtime's mark): a
// timer that fires or is cleared through a clear function leaves the record at
// once, so the record does not keep its handle until the end of the file.
test('a timer that fires, or is cleared through either clear function, leaves the record at once, before any judgement', async () => {
  /** @param {any} h */
  const held = (h) => state.byHandle.has(h) || [...state.record].some((e) => e.handle === h);
  /** @type {any[]} */
  const made = [];
  await inScenarioLife('F :: leaves', async () => {
    made.push(setTimeout(() => {}, 1), setTimeout(() => {}, 10000), setInterval(() => {}, 10000));
  });
  assert.deepStrictEqual(made.map(held), [true, true, true]);
  clearTimeout(made[1]);
  clearInterval(made[2]);
  assert.deepStrictEqual(made.map(held), [true, false, false]);
  await sleep(20);
  assert.deepStrictEqual(made.map(held), [false, false, false]);
});

test('a timer set while no scenario is alive is noted with no scenario', () => {
  const t = setTimeout(() => {}, 10000);
  assert.strictEqual(state.byHandle.get(t)?.scenario, null);
  assert.deepStrictEqual(pendingNamed(), []);
  clearTimeout(t);
});

test('the promise form is pending until it settles; the interval of timers/promises until its iteration ends (row 8)', async () => {
  /** @type {Promise<any> | null} */
  let p = null;
  /** @type {AsyncIterator<any> | null} */
  let it = null;
  await inScenarioLife('F :: promises', async () => {
    p = promises.setTimeout(20);
    it = promises.setInterval(5);
    void it.next();
  });
  try {
    assert.deepStrictEqual(pendingNamed(), ['F :: promises', 'F :: promises']);
    await p;
    assert.deepStrictEqual(pendingNamed(), ['F :: promises']);
  } finally {
    // Ended whatever the assertions say: no interval is left in this process.
    await /** @type {any} */ (it).return();
  }
  assert.deepStrictEqual(pendingNamed(), []);
});

/**
 * Run a feature's scenarios through runFeature with a stub runner, one after
 * another, as a runtime would. @param {string} text @param {(r: StepRegistry) => void} define
 */
async function runStub(text, define) {
  const registry = new StepRegistry();
  define(registry);
  /** @type {(() => Promise<void>)[]} */
  const bodies = [];
  runFeature(parseFeature(text, 'counter.feature'), registry, (_t, _o, fn) => { bodies.push(fn); });
  for (const b of bodies) await b();
}

const COUNTER = 'Feature: Counter\n  Scenario: the counter is saved\n    Given it is saved\n'
  + '  Scenario: the counter is shown\n    Given it is shown\n';

test('row 4: a timer set in a cleanup the scenario deferred, and by work that lands while a cleanup runs, are noted with that scenario', async () => {
  /** @type {any[]} */
  const made = [];
  await runStub(COUNTER, (r) => {
    r.define(/^it is saved$/, (w) => {
      w.defer(async () => {
        made.push(setTimeout(() => {}, 10000));
        await Promise.resolve().then(() => { made.push(setTimeout(() => {}, 10000)); });
      });
    });
    r.define(/^it is shown$/, () => {});
  });
  assert.deepStrictEqual(pendingNamed(), ['Counter :: the counter is saved', 'Counter :: the counter is saved']);
  for (const t of made) clearTimeout(t);
});

test('row 5: a timer set by work an earlier scenario left, landing in a later one, is noted with the later one', async () => {
  /** @type {any[]} */
  const made = [];
  /** @type {() => void} */
  let release = () => {};
  await runStub(COUNTER, (r) => {
    r.define(/^it is saved$/, () => {
      void new Promise((res) => { release = () => res(undefined); }).then(() => { made.push(setTimeout(() => {}, 10000)); });
    });
    r.define(/^it is shown$/, async () => { release(); await Promise.resolve(); await Promise.resolve(); });
  });
  assert.deepStrictEqual(pendingNamed(), ['Counter :: the counter is shown']);
  for (const t of made) clearTimeout(t);
});
