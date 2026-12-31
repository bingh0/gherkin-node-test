// @ts-check
'use strict';
// The definer shared by the early-exit fixtures (D17, D18, D57, D19), run on
// Node, Bun, Deno and vitest by test/steps/runs-that-end-early.steps.js and
// test/early-exit.test.js; never auto-discovered. What a run does is read from
// the environment, so one suite serves every row:
//   EXIT_IN    the scenario whose step ends the process (set | saved | shown)
//   EXIT_CODE  the code it ends with (default 0)
//   EXIT_HOW   how: process.exit (default) | Deno.exit | Deno.exit-bare | Deno.exit-str (the code '0') | timer | promise | exitCode
//              | defer (inside a world.defer cleanup of the step) | worker (a
//              node:worker_threads worker ends ITS OWN process object) | signal
//              (the process sends itself SIGTERM) | signal-handler (the user's
//              SIGTERM handler ends it with the code) | late-timer (a timer that ends the process 250 ms later, while
//              the scenario "shown" is running; D19's second limit)
//   HANG_IN    the scenario whose step never settles (the runtime's timeout ends it; its marker would stay)
//   EARLY_DIR  counter (default) | debt (a @todo scenario that fails as declared; DEBT_PASSES=1 makes it pass)
//   MANIFEST   the manifest path the suite asks for (none when unset)
//   FAIL_IN    the scenario(s) whose step throws (a comma list: set,saved)
//   AMBIGUOUS  1: a second definition makes the scenario "saved" ambiguous (the runner
//              registers a failing test under that scenario's title)
//   CATCH_LATE 1: the step "set" makes a late definition and swallows the refusal
//              (a refusal on record that no failing test showed)
//   EARLY_RESET 1: a definer registers an exit listener that resets the code to 0, BEFORE
//              the runner's judge is installed (an earlier listener, not D19's later one)
//   BIND       1: the scenarios run through bindRunner(the runtime's own test)
//   END_HOOK   0 | 1 | 3: a user end hook that ends the process with that code
//              after the last scenario (registered with the runtime's own hook)
//   EXIT_HOW_AT_END  how END_HOOK ends it: process.exit (default) | Deno.exit
//   LATE_RESET 1: a user exit listener, registered after the runner's own, that
//              sets the exit code back to 0 (D19's first limit)
//   EXIT_AFTER the scenario after whose end the test file's own code ends the process (set | saved | shown), with
//              EXIT_CODE: a hook of the runtime that runs after each test, so the exit is in no scenario's life (D175;
//              Node and Bun, the runtimes judged for it)
const env = process.env;

/** @param {string} how @param {number} code @param {any} [w] the world */
function endProcess(how, code, w) {
  const G = /** @type {any} */ (globalThis);
  if (how === 'Deno.exit') G.Deno.exit(code);
  else if (how === 'Deno.exit-bare') G.Deno.exit();
  else if (how === 'Deno.exit-str') G.Deno.exit('0');
  else if (how === 'defer') w.defer(() => process.exit(code));
  else if (how === 'worker') {
    const { Worker } = require('node:worker_threads');
    new Worker(`process.exit(${code})`, { eval: true });
    return new Promise((r) => setTimeout(r, 400));
  } else if (how === 'signal') process.kill(process.pid, 'SIGTERM');
  else if (how === 'signal-handler') {
    // the user's own handler of the signal ends the process with 0
    process.on('SIGTERM', () => process.exit(code));
    process.kill(process.pid, 'SIGTERM');
  }
  else if (how === 'late-timer') setTimeout(() => process.exit(code), 250);
  else if (how === 'timer') setTimeout(() => process.exit(code), 0);
  else if (how === 'promise') Promise.resolve().then(() => process.exit(code));
  else if (how === 'exitCode') process.exitCode = code;
  else process.exit(code);
}

/** @param {string} here @param {any} w the world */
function step(here, w, reg) {
  /** @type {any} */ (globalThis).earlyExitLastStep = here; // for EXIT_AFTER: the scenario whose step ran last
  if (here === 'set' && env.CATCH_LATE === '1') {
    try { reg.define(/^a late definition$/, () => {}); } catch { /* swallowed on purpose: the refusal stays on record */ }
  }
  if (here === 'shown' && env.EXIT_HOW === 'late-timer') return new Promise((r) => setTimeout(r, 700));
  if (env.HANG_IN === here) return new Promise(() => {});
  if ((env.FAIL_IN ?? '').split(',').includes(here)) throw new Error(`the scenario ${here} fails on purpose`);
  if (env.EXIT_IN === here) {
    const pending = endProcess(env.EXIT_HOW || 'process.exit', Number(env.EXIT_CODE ?? 0), w);
    if (pending) return pending;
    // timer and promise: the scenario goes on for a moment, so the exit lands in it
    if (env.EXIT_HOW === 'timer' || env.EXIT_HOW === 'promise' || env.EXIT_HOW === 'signal' || env.EXIT_HOW === 'signal-handler') return new Promise((r) => setTimeout(r, 400));
  }
  return undefined;
}

/** @param {import('../../index.js').StepRegistry} reg */
exports.define = (reg) => {
  if (env.EARLY_RESET === '1') process.on('exit', () => { process.exitCode = 0; });
  reg.define(/^the counter is set$/, (w) => step('set', w, reg));
  reg.define(/^the counter is saved$/, (w) => step('saved', w, reg));
  if (env.AMBIGUOUS === '1') reg.define(/^the counter is sav.d$/, () => {});
  reg.define(/^the counter is shown$/, (w) => step('shown', w, reg));
  reg.define(/^the counter is kept$/, () => {});
};

/** The definer of the debt feature: its @todo scenario fails as declared, unless DEBT_PASSES=1. @param {import('../../index.js').StepRegistry} reg */
exports.defineDebt = (reg) => {
  // DEBT_REFUSES=1: the declared-debt step makes a late definition, which the runner refuses
  // (a binding defect, not the declared debt).
  reg.define(/^the debt is declared$/, () => { if (env.DEBT_REFUSES === '1') reg.define(/^a late definition$/, () => {}); if (env.DEBT_PASSES !== '1') throw new Error('the declared debt fails'); });
  reg.define(/^the rest is fine$/, () => {});
  reg.define(/^the counter is kept$/, () => {});
};

/**
 * The user's own code of the run, registered after the runFeatures call: an
 * end hook of the runtime that ends the process (END_HOOK), and a late exit
 * listener that resets the code (LATE_RESET).
 */
exports.userCode = (/** @type {((fn: () => void) => void) | undefined} */ hook) => {
  const G = /** @type {any} */ (globalThis);
  if (env.LATE_RESET === '1') process.on('exit', () => { process.exitCode = 0; });
  if (env.EXIT_AFTER) {
    const afterEach = process.versions.bun ? require('bun:test').afterEach : require('node:test').afterEach;
    afterEach(() => { if (G.earlyExitLastStep === env.EXIT_AFTER) process.exit(Number(env.EXIT_CODE ?? 0)); });
  }
  if (env.END_HOOK === undefined || env.END_HOOK === '') return;
  const end = () => endProcess(env.EXIT_HOW_AT_END || 'process.exit', Number(env.END_HOOK));
  if (hook) hook(end); // vitest: its own afterAll, handed in by the spec
  else if (G.Deno?.version) G.addEventListener('unload', end); // Deno's node:test after() does not run
  else if (process.versions.bun) require('bun:test').afterAll(end);
  else require('node:test').after(end);
};
