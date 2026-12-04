// @ts-check
'use strict';
// The fixture of the placing at the end of the process (D151; unit 9b): the
// suite of fixtures/outside/ (counter/, its definer and its FAIL_* settings),
// with the user code a row needs around it. Spawned through
// fixtures/outside/spawn.js with SUITE set to this file; never auto-discovered.
//   EXIT_LISTENER  before | after: a process 'exit' listener of the user's,
//                  registered before or after the runFeatures call, prints
//                  whether this run's manifest is in its place when it runs;
//                  throw-after: one registered after the call throws (an
//                  unload listener on Deno)
//   UNLOAD_EXIT    dir: on Deno, an unload listener of the user's registered
//                  before the call puts a folder that holds a file in the
//                  manifest's place and ends the process with Deno.exit(0)
//   PROBE          1: an end hook of the test file prints whether this run's
//                  manifest and its pending file exist there
//   SABOTAGE       foreign: an end hook puts a file that is not the runner's
//                  under the pending name; dir: an end hook puts a folder
//                  that holds a file in the manifest's place
//   SIGNAL         1: an end hook ends the process with SIGTERM
//   WORKER_EXIT    1: an end hook starts a Node-kind worker that ends itself
//                  with process.exit(0)
//   EXIT_LISTENER  clear: one registered before the call sets process.exitCode
//                  to undefined (second read 4A)
//   END_REJECT    1: the end hook leaves a rejection nobody handles (second read 8A)
//   UNLOAD_REFUSE before: on Deno, an unload listener of the user's registered
//                  before the runFeatures call raises and catches a refusal
//                  (second read 3A)
//   LATE_REFUSAL   1: an end hook defines a step after the registry closed
//                  and catches the refusal (it stays on record, D148)
//   EXIT_IN_END    process | deno: the test file's end hook (not an unload
//                  listener) ends the process with 0 by process.exit or by
//                  Deno.exit
// END_HOOK and the FAIL_* settings are define.js's. MANIFEST names the
// manifest, as for suite.fixture.js; it must be set.
const fs = require('node:fs');
const path = require('node:path');
const { runFeatures } = require('../../index');
const { define, userCode } = require('./define');

const env = process.env;
const manifest = /** @type {string} */ (env.MANIFEST);
const pending = `${path.resolve(manifest)}.pending`;
/** Whether this run's manifest is in its place: it holds a row of this run. */
const placed = () => {
  try { return fs.readFileSync(manifest, 'utf8').includes('"title":"the counter is set"'); } catch { return false; }
};
/** @param {string} who */
const listener = (who) => process.on('exit', () => {
  console.error(`LISTENER ${who}: the manifest of this run is ${placed() ? 'present' : 'absent'}`);
});

/** The test file's end hook on this runtime. @param {() => any} fn */
function endHook(fn) {
  if (process.versions.bun) require('bun:test').afterAll(fn);
  else require('node:test').after(fn);
}

/** A folder that holds a file in the manifest's place: no file can be moved there. */
const sabotageDir = () => {
  fs.rmSync(manifest, { force: true });
  fs.mkdirSync(manifest);
  fs.writeFileSync(path.join(manifest, 'keep'), 'x');
};
const G = /** @type {any} */ (globalThis);
/** @type {any} */
let registry = null;

if (env.EXIT_LISTENER === 'before') listener('before');
if (env.EXIT_LISTENER === 'clear') process.on('exit', () => { process.exitCode = undefined; });
if (env.UNLOAD_REFUSE === 'before') {
  G.addEventListener('unload', () => { try { registry.define(/^defined in unload$/, () => {}); } catch { /* caught on purpose */ } });
}
if (env.UNLOAD_EXIT === 'dir') G.addEventListener('unload', () => { sabotageDir(); G.Deno.exit(0); });
runFeatures(path.join(__dirname, 'counter'), { counter: (reg) => { registry = reg; define(reg); } }, { manifest });
if (env.EXIT_LISTENER === 'after') listener('after');
if (env.EXIT_LISTENER === 'throw-after') {
  if (G.Deno) G.addEventListener('unload', () => { throw new Error('the user\'s unload listener fails'); });
  else process.on('exit', () => { throw new Error('the user\'s exit listener fails'); });
}

if (env.PROBE === '1') {
  endHook(() => {
    console.error(`PROBE: the manifest of this run is ${placed() ? 'present' : 'absent'}, `
      + `the pending file is ${fs.existsSync(pending) ? 'present' : 'absent'}`);
  });
}
if (env.SABOTAGE === 'foreign') endHook(() => { fs.writeFileSync(pending, 'not the runner\'s\n'); });
if (env.SABOTAGE === 'dir') endHook(sabotageDir);
if (env.END_REJECT === '1') endHook(() => { Promise.reject(new Error('the end hook rejects')); });
if (env.LATE_REFUSAL === '1') {
  endHook(() => { try { registry.define(/^a late definition$/, () => {}); } catch { /* caught on purpose */ } });
}
if (env.SIGNAL === '1') endHook(() => { process.kill(process.pid, 'SIGTERM'); });
if (env.WORKER_EXIT === '1') {
  endHook(() => new Promise((resolve) => {
    const w = new (require('node:worker_threads').Worker)('process.exit(0)', { eval: true });
    w.on('exit', (/** @type {number} */ code) => { console.error(`WORKER: ended with ${code}`); resolve(undefined); });
  }));
}
if (env.EXIT_IN_END) {
  endHook(() => {
    const D = /** @type {any} */ (globalThis).Deno;
    if (env.EXIT_IN_END === 'deno') D.exit(0);
    else process.exit(0);
  });
}
// Last, so that its end hook (END_HOOK) runs after the hooks above.
userCode();
