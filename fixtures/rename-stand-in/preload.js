'use strict';
// fixtures/rename-stand-in/preload.js -- a stand-in for a file system that refuses a rename, for
// test/rename-retry.test.js. Loaded with `node --require` into a child run. It stands in for the
// logic only, not for Windows: it makes `process.platform` read what the test says and makes
// `fs.renameSync` (or the call the row names) fail with a chosen code a chosen number of times, for the renames that place the
// run's manifest (a name that holds `run-manifest.ndjson`), and writes one line to a log for every
// such try (a monotonic time in ms, the code). Each refusal's message carries its number
// (and to `<log>.waits` one line for every wait the run asks of `Atomics.wait`: the milliseconds asked).
// (`refusal #N`), so a test can tell which one was thrown. The product has no seam for it: it
// replaces the values the product reads.
// STAND_IN = JSON { platform, code, refuse: <number of refusals> | 'always', log: <path>,
//   cleanUp?: <code> (every removal of a short-lived file by `fs.rmSync` is refused with this code, in words of its own),
//   finalOnly?: true (only the rename onto the manifest's own name; else the pending name too),
//   freeze?: true (at the first refusal `performance.now` stands still, as a step's fake timers leave it),
//   during?: <path of a script> (run to its end, synchronously, in a plain `node`, at the first refusal: another run that begins placing while this one waits),
//   clockBackMs?: <number> (after the first refusal `Date.now()` reads that much earlier: the wall clock stepping back)
//   call?: 'unlink' | 'lstat' | 'open' | 'lstat-real' (in place of the rename: the removal of the pending file, the
//     lstat or the open of the pending file, or the lstat of the manifest's own name), or, for a manifest that is a
//     link, 'realpath' | 'readlink' | 'realpath-folder' (the calls that follow it: of the manifest's own name, and of the
//     folder the link stands in, which is the folder of `log`),
//   from?: 'exit' (refuse only once the process is in its exit listeners: the placing) | 'placed' (only once the
//     manifest's final rename has happened) }
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { performance } = require('node:perf_hooks');
const spec = JSON.parse(process.env.STAND_IN || '{}');
Object.defineProperty(process, 'platform', { value: spec.platform, configurable: true });
// The wait the product asks for at each try, as asked (the time a wait really takes depends on the
// machine's load, so a test of the waits' growth reads what was asked, not what was measured).
const realWait = Atomics.wait;
const now = performance.now.bind(performance);
Atomics.wait = function wait(array, index, value, ms) {
  fs.appendFileSync(`${spec.log}.waits`, `${ms}\n`);
  return realWait.call(this, array, index, value, ms);
};
const call = spec.call || 'rename';
const NAMES = { rename: 'renameSync', unlink: 'unlinkSync', lstat: 'lstatSync', open: 'openSync', 'lstat-real': 'lstatSync',
  realpath: 'realpathSync', readlink: 'readlinkSync', 'realpath-folder': 'realpathSync' };
let exiting = false;
// Registered before the runner loads, so it runs before the runner's own exit listener.
process.on('exit', () => { exiting = true; });
let placed = false;
if (spec.from === 'placed') {
  const rename = fs.renameSync;
  fs.renameSync = function renameSync(from, to) {
    rename.call(this, from, to);
    if (String(to).endsWith('run-manifest.ndjson')) placed = true;
  };
}
/** Is this the call the row refuses? @param {unknown[]} args */
function matches(args) {
  if (spec.from === 'exit' && !exiting) return false;
  if (spec.from === 'placed' && !placed) return false;
  if (call === 'rename') return spec.finalOnly ? String(args[1]).endsWith('run-manifest.ndjson') : String(args[1]).includes('run-manifest.ndjson');
  if (call === 'realpath-folder') return String(args[0]) === path.dirname(spec.log);
  if (['lstat-real', 'realpath', 'readlink'].includes(call)) return String(args[0]).endsWith('run-manifest.ndjson');
  return String(args[0]).endsWith('run-manifest.ndjson.pending');
}
if (spec.cleanUp) {
  const rm = fs.rmSync;
  fs.rmSync = function rmSync(file, ...rest) {
    if (/run-manifest\.ndjson\.pending\.[0-9a-f-]{36}$/.test(String(file))) throw Object.assign(new Error(`${spec.cleanUp}: the clean-up is refused`), { code: spec.cleanUp });
    return rm.call(this, file, ...rest);
  };
}
const real = fs[NAMES[call]];
let refused = 0;
fs[NAMES[call]] = function standIn(...args) {
  if (!matches(args)) return real.apply(this, args);
  fs.appendFileSync(spec.log, `${now()} ${spec.code}\n`);
  if (spec.refuse === 'always' || refused < spec.refuse) {
    refused += 1;
    if (refused === 1 && spec.during) {
      const env = { ...process.env };
      delete env.STAND_IN;
      spawnSync(process.execPath, [spec.during], { env, stdio: 'ignore' });
    }
    if (refused === 1 && spec.freeze) performance.now = () => 5;
    if (refused === 1 && spec.clockBackMs) {
      const realNow = Date.now;
      Date.now = () => realNow() - spec.clockBackMs;
    }
    const e = new Error(`${spec.code}: stand-in refusal #${refused}, ${call} '${args.map(String).join("' -> '")}'`);
    /** @type {any} */ (e).code = spec.code;
    throw e;
  }
  return real.apply(this, args);
};
