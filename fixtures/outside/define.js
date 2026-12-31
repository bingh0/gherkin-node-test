// @ts-check
'use strict';
// The definer of the fixtures of failures outside a step (D28, D29, D30, D84,
// D135; unit 9), run on Node, Bun, Deno and vitest by test/outside.test.js and
// test/steps/failures-outside-a-step.steps.js; never auto-discovered. What a
// run does is read from the environment:
//   FAIL_HOW   how the work a step does not await fails: timer (setTimeout) |
//              reject (a rejected promise) | immediate (setImmediate) |
//              microtask (queueMicrotask) | emitter (an EventEmitter's 'error'
//              with no listener) | stream (a stream destroyed with an error) |
//              worker (a browser-kind Worker whose code throws; nobody listens) |
//              worker-listened (the step listens to it and does not mark the
//              failure as handled) | worker-handled (the step's listener calls
//              event.preventDefault()) | late-definition (a timer of the
//              step defines a step: a refusal of the runner's own, not a
//              failure outside a step) | nullproto (a promise rejected with an
//              object that cannot be turned into text) | stack-getter (a
//              promise rejected with an Error whose stack getter throws) |
//              crlf (a promise rejected with an Error whose message has a
//              CR LF line break) | io (a file read whose callback throws) |
//              io-reject (a promise that rejects after a file read) | child (a
//              child process whose callback throws) | node-worker (a
//              Node-kind worker whose code throws, on every runtime)
//              Every kind but the workers prints "FIXTURE: the failing work
//              runs" when its failure is raised, so a row can tell a failure
//              that happened from one that never did.
//   FAIL_IN    the scenario whose step starts that work: set | saved | shown,
//              or load (the definer itself, while the test file loads)
//   FAIL_WHEN  now (default: the work fails while its own scenario still runs) |
//              later (it fails while the scenario "shown" runs) |
//              after (it fails after the step returned, with nothing left to run
//              when FAIL_IN is the last scenario)
//   FAIL_TWICE 1: the step starts the failing work twice (two failures)
//   EXIT_IN    a scenario whose step ends the process with EXIT_CODE (Deno.exit
//              on Deno, process.exit elsewhere); EXIT_LATER=1: from a timer of
//              0 ms the step leaves behind
//   FAIL_DELAY the delay in ms of work that fails now or after (default 0)
//   CATCH_LATE_DEFINITION  a scenario whose step defines a step too late and
//              catches the refusal (the refusal is on record, D148)
//   END_HOOK_DIRECT  1: on Deno the end hook calls Deno.exit, not process.exit
//   FLAKY      a scenario whose step fails the first time only (vitest retry)
//   END_HOOK   a code: a user end hook ends the process with it after the last
//              scenario (0: the exit judge, unit 8's open point; 3: a red code kept)
const env = process.env;

const wait = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
const G = /** @type {any} */ (globalThis);

/** Say that the failing work runs, and make its error. @param {string} message */
function fail(message) {
  console.error(`FIXTURE: the failing work runs: ${message}`);
  return new Error(message);
}

/**
 * Start work that is not awaited and fails after `delay` ms (0: as soon as the
 * runtime gets to it). Returns nothing: the step does not wait for it.
 * @param {string} how @param {number} delay
 */
function startFailingWork(how, delay, tag = '') {
  const f = (/** @type {string} */ m) => fail(m + tag);
  const later = (/** @type {() => void} */ fn) => (delay > 0 ? setTimeout(fn, delay) : fn());
  if (how === 'late-definition') {
    setTimeout(() => { /** @type {any} */ (registry).define(/^a late definition$/, () => {}); }, delay);
    return;
  }
  if (how === 'timer') setTimeout(() => { throw f('the timer of the step fails'); }, delay);
  else if (how === 'reject') later(() => { Promise.reject(f('the promise of the step fails')); });
  else if (how === 'immediate') later(() => setImmediate(() => { throw f('the immediate of the step fails'); }));
  else if (how === 'microtask') later(() => queueMicrotask(() => { throw f('the microtask of the step fails'); }));
  else if (how === 'emitter') {
    const { EventEmitter } = require('node:events');
    const e = new EventEmitter();
    setTimeout(() => e.emit('error', f('the emitter of the step fails')), delay);
  } else if (how === 'stream') {
    const { Readable } = require('node:stream');
    later(() => {
      const s = new Readable({ read() { this.destroy(f('the stream of the step fails')); } });
      s.resume();
    });
  } else if (how === 'crlf') {
    later(() => { Promise.reject(f('the first line\r\nthe second line')); });
  } else if (how === 'nullproto') {
    later(() => { f('a value with no prototype'); Promise.reject(Object.create(null)); });
  } else if (how === 'stack-getter') {
    later(() => {
      const e = f('the stack getter fails');
      Object.defineProperty(e, 'stack', { get() { throw new Error('the stack getter throws'); } });
      Promise.reject(e);
    });
  } else if (how === 'io') {
    // Unit 9b: work backed by a file read, later than any one-turn wait.
    require('node:fs').readFile(__filename, () => { throw f('the file read of the step fails'); });
  } else if (how === 'io-reject') {
    require('node:fs').promises.readFile(__filename).then(() => { throw f('the promise after a file read fails'); });
  } else if (how === 'child') {
    // A child that takes 300 ms: one that ends at once races the end of a
    // Deno test file (the gate of unit 10).
    require('node:child_process').execFile(process.execPath, [typeof Deno !== 'undefined' ? 'eval' : '-e', 'setTimeout(() => {}, 300)'], () => {
      throw f('the child process of the step fails');
    });
  } else if (how === 'node-worker') {
    // The Node kind on every runtime (Deno has it through node:worker_threads).
    const code = `setTimeout(() => { throw new Error('the worker of the step fails'); }, ${delay});`;
    new (require('node:worker_threads').Worker)(code, { eval: true });
  } else if (how.startsWith('worker')) {
    // The browser kind on Deno; Node has no global Worker, so there the step
    // starts the Node kind, which Node reports on (D84's Node half).
    const code = `setTimeout(() => { throw new Error('the worker of the step fails'); }, ${delay});`;
    const w = G.Worker && G.Deno
      ? new G.Worker(`data:text/javascript,${encodeURIComponent(code)}`, { type: 'module' })
      : new (require('node:worker_threads').Worker)(code, { eval: true });
    /** @param {any} ev */
    const listener = (ev) => {
      console.error(`the author's listener saw: ${ev?.message ?? ev}`);
      if (how === 'worker-handled') ev.preventDefault?.();
    };
    if (how !== 'worker') {
      if (typeof w.addEventListener === 'function') w.addEventListener('error', listener);
      else w.on('error', listener);
    }
  } else throw new Error(`fixtures/outside: unknown FAIL_HOW ${how}`);
}

/** How long a step of `here` waits, so that the work lands where FAIL_WHEN says. @param {string} here */
function stepWait(here) {
  const when = env.FAIL_WHEN || 'now';
  if (when === 'now' && env.FAIL_IN === here) return 400;
  if (when === 'later' && here === 'shown') return 600;
  return 0;
}

/** @type {Record<string, number>} */
const calls = {};

/** @param {string} here */
async function step(here) {
  calls[here] = (calls[here] ?? 0) + 1;
  if (env.FLAKY === here && calls[here] === 1) throw new Error(`the scenario ${here} fails the first time`);
  if (env.FAIL_IN === here && env.FAIL_HOW) {
    const when = env.FAIL_WHEN || 'now';
    // now: lands at once, while this step still waits; later: lands 200 ms on,
    // while "shown" waits; after: lands at once, after this step has returned.
    const delay = when === 'later' ? 200 : Number(env.FAIL_DELAY ?? 0);
    startFailingWork(env.FAIL_HOW, delay);
    if (env.FAIL_TWICE === '1') startFailingWork(env.FAIL_HOW, delay + 10, ' (the second failure)');
  }
  if (env.CATCH_LATE_DEFINITION === here) {
    try { /** @type {any} */ (registry).define(/^a caught late definition$/, () => {}); } catch { /* caught on purpose */ }
  }
  const ms = stepWait(here);
  if (ms > 0) await wait(ms);
  if (env.EXIT_IN === here) {
    const end = () => (G.Deno?.version ? G.Deno.exit(Number(env.EXIT_CODE)) : process.exit(Number(env.EXIT_CODE)));
    // EXIT_LATER=1: a timer of 0 ms ends the process after the step returned,
    // when no scenario is running any more.
    if (env.EXIT_LATER === '1') setTimeout(end, 0);
    else end();
  }
}

/** The registry of the counter feature, for the late definition. @type {import('../../index.js').StepRegistry | null} */
let registry = null;

/** @param {import('../../index.js').StepRegistry} reg */
exports.define = (reg) => {
  registry = reg;
  if (env.FAIL_IN === 'load' && env.FAIL_HOW) startFailingWork(env.FAIL_HOW, 0);
  reg.define(/^the counter is set$/, () => step('set'));
  reg.define(/^the counter is saved$/, () => step('saved'));
  reg.define(/^the counter is shown$/, () => step('shown'));
  reg.define(/^the counter is kept$/, () => {});
};

/** The definer of last-saved/ (two scenarios, "saved" last). @param {import('../../index.js').StepRegistry} reg */
exports.defineLastSaved = (reg) => {
  reg.define(/^the counter is set$/, () => step('set'));
  reg.define(/^the counter is saved$/, () => step('saved'));
  reg.define(/^the counter is kept$/, () => {});
};

/** The user's own end hook (END_HOOK): it ends the process with that code after the last scenario. */
exports.userCode = () => {
  if (env.END_HOOK === undefined || env.END_HOOK === '') return;
  // END_HOOK_DIRECT=1 (Deno): the hook calls Deno.exit itself, so the exit
  // listener of process.exit is not passed (second read, 1D).
  const end = () => (env.END_HOOK_DIRECT === '1' && G.Deno?.version
    ? G.Deno.exit(Number(env.END_HOOK)) : process.exit(Number(env.END_HOOK)));
  if (G.Deno?.version) G.addEventListener('unload', end);
  else if (process.versions.bun) require('bun:test').afterAll(end);
  else require('node:test').after(end);
};
