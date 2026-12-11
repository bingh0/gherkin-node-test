'use strict';
// fixtures/rename-stand-in/preload.js -- a stand-in for a file system that refuses a rename, for
// test/rename-retry.test.js. Loaded with `node --require` into a child run. It stands in for the
// logic only, not for Windows: it makes `process.platform` read what the test says and makes
// `fs.renameSync` fail with a chosen code a chosen number of times, for the renames that place the
// run's manifest (a name that holds `run-manifest.ndjson`), and writes one line to a log for every
// such try (a monotonic time in ms, the code). Each refusal's message carries its number
// (and to `<log>.waits` one line for every wait the run asks of `Atomics.wait`: the milliseconds asked).
// (`refusal #N`), so a test can tell which one was thrown. The product has no seam for it: it
// replaces the values the product reads.
// STAND_IN = JSON { platform, code, refuse: <number of refusals> | 'always', log: <path>,
//   finalOnly?: true (only the rename onto the manifest's own name; else the pending name too),
//   during?: <path of a script> (run to its end, synchronously, in a plain `node`, at the first refusal: another run that begins placing while this one waits),
//   clockBackMs?: <number> (after the first refusal `Date.now()` reads that much earlier: the wall clock stepping back) }
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const { performance } = require('node:perf_hooks');
const spec = JSON.parse(process.env.STAND_IN || '{}');
Object.defineProperty(process, 'platform', { value: spec.platform, configurable: true });
// The wait the product asks for at each try, as asked (the time a wait really takes depends on the
// machine's load, so a test of the waits' growth reads what was asked, not what was measured).
const realWait = Atomics.wait;
Atomics.wait = function wait(array, index, value, ms) {
  fs.appendFileSync(`${spec.log}.waits`, `${ms}\n`);
  return realWait.call(this, array, index, value, ms);
};
const real = fs.renameSync;
let refused = 0;
fs.renameSync = function renameSync(from, to, ...rest) {
  if (!(spec.finalOnly ? String(to).endsWith('run-manifest.ndjson') : String(to).includes('run-manifest.ndjson'))) return real.call(this, from, to, ...rest);
  fs.appendFileSync(spec.log, `${performance.now()} ${spec.code}\n`);
  if (spec.refuse === 'always' || refused < spec.refuse) {
    refused += 1;
    if (refused === 1 && spec.during) {
      const env = { ...process.env };
      delete env.STAND_IN;
      spawnSync(process.execPath, [spec.during], { env, stdio: 'ignore' });
    }
    if (refused === 1 && spec.clockBackMs) {
      const realNow = Date.now;
      Date.now = () => realNow() - spec.clockBackMs;
    }
    const e = new Error(`${spec.code}: stand-in refusal #${refused}, rename '${from}' -> '${to}'`);
    /** @type {any} */ (e).code = spec.code;
    throw e;
  }
  return real.call(this, from, to, ...rest);
};
