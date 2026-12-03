// @ts-check
'use strict';
// The definer of the fixtures of pending timers (unit 10: D107, D117, D155 to
// D158), run on Node, Bun and Deno by test/pending-timers-end.test.js; never
// auto-discovered. What a run does is read from the environment:
//   TIMER_IN    where the timer is set: saved | shown (a step of that
//               scenario) | cleanup (a cleanup "saved" deferred) |
//               cleanup-work (work that lands while that cleanup runs) |
//               leftover (work "saved" left unawaited, landing while "shown"
//               runs) | both (a step of each scenario) | load (when the test
//               file loads, outside every scenario)
//   TIMER_HOW   global (setTimeout, the default) | interval (setInterval) |
//               timers (setTimeout of node:timers) | promise (setTimeout of
//               node:timers/promises) | promise-interval (setInterval of
//               node:timers/promises, iterated once) | immediate (setImmediate) |
//               copy (D158: setTimeout through the copy early.js took before
//               the runner loaded) |
//               D157, a time limit the runtime keeps, on work that finishes at
//               once and is awaited: abort (AbortSignal.timeout on a file
//               read) | socket (a socket's time limit, on a connection to a
//               local server, left open and not waited for) | child (the time
//               limit of a child process that ends at once) |
//               chain (a timer of 0 ms whose callback sets the timer, after the
//               scenario's life: review F2 of unit 10, a declared limit) |
//               fetch (the step awaits the global fetch of a local server, with
//               no signal: review F3 of unit 10, the runtime's own timer)
//   TIMER_MS    its delay in ms (default 60000)
//   TIMER_UNREF 1: the timer is marked so that the runtime does not wait for it
//   WORKER      node (a worker of node:worker_threads) | browser (the global
//               Worker) | bad (the global Worker, called so that it throws and
//               starts nothing), started by the step of "saved" (D124, D126); WORKER_IN
//               load starts it when the test file loads instead
//   WORKER_CODE ends (the default) | fails: the worker's code
//   WORKER_AWAIT 1: the step awaits the worker's end (the Node kind: its
//               'exit' event; the browser kind, which never ends by itself:
//               its 'error' event or 500 ms, whichever is first, without
//               marking the error handled); only for the evidence of question
//               7 of the hand-over of unit 10
//   EXIT_IN_STEP a code: the step of "saved" calls process.exit with it after
//               it set its timer
//   HOST_EXITS  1: the test file's own end hook, registered after the call,
//               calls process.exit(0) (a host that ends the process there)
//   HOST_CLEARS 1: the test file's own end hook, registered after the call,
//               clears every timer the fixture set (row 11)
// Every timer the fixture sets is kept in `planted`, for HOST_CLEARS.
const path = require('node:path');
const url = require('node:url');
const timers = require('node:timers');
const timersAsync = require('node:timers/promises');

const env = process.env;
/** @type {{ clear: () => void }[]} */
const planted = [];

/** @returns {Promise<void> | void} */
function plant() {
  const ms = Number(env.TIMER_MS ?? 60000);
  const how = env.TIMER_HOW ?? 'global';
  const unref = env.TIMER_UNREF === '1';
  /** @param {any} t */
  const keep = (t) => { if (unref) t.unref(); return t; };
  if (how === 'global') { const t = keep(setTimeout(() => { console.error('FIXTURE: the timer fired'); }, ms)); planted.push({ clear: () => clearTimeout(t) }); return; }
  if (how === 'interval') { const t = keep(setInterval(() => {}, ms)); planted.push({ clear: () => clearInterval(t) }); return; }
  if (how === 'timers') { const t = keep(timers.setTimeout(() => {}, ms)); planted.push({ clear: () => timers.clearTimeout(t) }); return; }
  if (how === 'promise' || how === 'promise-interval') {
    const ac = new AbortController();
    const opts = { signal: ac.signal, ref: !unref };
    if (how === 'promise') timersAsync.setTimeout(ms, undefined, opts).catch(() => {});
    else timersAsync.setInterval(ms, undefined, opts).next().catch(() => {});
    planted.push({ clear: () => ac.abort() });
    return;
  }
  if (how === 'immediate') { setImmediate(() => {}); return; }
  if (how === 'copy') { const t = keep(require('./early').later(() => {}, ms)); planted.push({ clear: () => clearTimeout(t) }); return; }
  if (how === 'abort' || how === 'socket' || how === 'child') return limit(how, ms);
  if (how === 'chain') { setTimeout(() => { const t = keep(setTimeout(() => {}, ms)); planted.push({ clear: () => clearTimeout(t) }); }, 0); return; }
  if (how === 'fetch') return fetchLocal();
  throw new Error(`fixtures/pending: unknown TIMER_HOW ${how}`);
}

/**
 * D157: a time limit the runtime keeps for the author, set on work that
 * finishes at once; the step awaits the work, the limit is left as it is.
 * @param {string} how @param {number} ms @returns {Promise<void>}
 */
async function limit(how, ms) {
  if (how === 'abort') {
    await require('node:fs/promises').readFile(__filename, { signal: AbortSignal.timeout(ms) });
    return;
  }
  if (how === 'child') {
    const isDeno = !!(/** @type {any} */ (globalThis).Deno);
    await new Promise((res, rej) => {
      require('node:child_process').execFile(process.execPath, isDeno ? ['eval', ''] : ['-e', ''], { timeout: ms },
        (/** @type {any} */ err) => (err ? rej(err) : res(undefined)));
    });
    return;
  }
  const net = require('node:net');
  // Every handle unref'd once the round trip is done: the process does not wait for the connection.
  const server = net.createServer((c) => { c.on('data', (d) => { c.write(d); c.unref(); }); });
  await new Promise((res) => { server.listen(0, '127.0.0.1', () => res(undefined)); });
  const socket = net.connect(/** @type {any} */ (server.address()).port, '127.0.0.1');
  socket.setTimeout(ms);
  await new Promise((res) => { socket.once('data', res); socket.write('ping'); });
  socket.unref();
  server.unref();
}

/**
 * Review F3 of unit 10: the global fetch of a local server that answers at
 * once and closes the connection; the step awaits the body, nothing else.
 * @returns {Promise<void>}
 */
async function fetchLocal() {
  const http = require('node:http');
  const server = http.createServer((_q, s) => { s.setHeader('connection', 'close'); s.end('ok'); });
  await new Promise((res) => { server.listen(0, '127.0.0.1', () => res(undefined)); });
  const port = /** @type {any} */ (server.address()).port;
  await (await fetch(`http://127.0.0.1:${port}/`)).text();
  server.close();
  server.unref();
}

/**
 * Start the worker WORKER names, running the code WORKER_CODE names; nothing
 * listens to it, unless WORKER_AWAIT asks the step to await its end.
 * @returns {Promise<void> | void}
 */
function startWorker() {
  // WORKER=bad (second read of unit 10, 6.1): a construction that throws; no worker starts.
  if (env.WORKER === 'bad') {
    try { new Worker(/** @type {any} */ (undefined)); } catch { /* no worker was started */ }
    return;
  }
  const file = path.join(__dirname, `worker-${env.WORKER_CODE ?? 'ends'}.js`);
  const awaited = env.WORKER_AWAIT === '1';
  if (env.WORKER === 'node') {
    const w = new (require('node:worker_threads').Worker)(file);
    if (awaited) return new Promise((res) => { w.once('exit', () => res(undefined)); });
    return;
  }
  const w = new Worker(url.pathToFileURL(file).href, { type: 'module' });
  if (awaited) {
    return new Promise((res) => {
      const t = setTimeout(() => { w.terminate(); res(undefined); }, 500);
      w.addEventListener('error', () => { clearTimeout(t); res(undefined); });
    });
  }
}

/** @type {() => void} */
let release = () => {};

/** @param {import('../../index.js').StepRegistry} r */
function define(r) {
  r.define(/^the counter is saved$/, async (/** @type {any} */ w) => {
    const where = env.TIMER_IN;
    if (env.WORKER && env.WORKER_IN !== 'load') await startWorker();
    if (where === 'saved' || where === 'both') {
      const planted = plant();
      // EXIT_IN_STEP=<code>: the step ends the process itself (second read of unit 10, 3.6).
      if (env.EXIT_IN_STEP !== undefined) process.exit(Number(env.EXIT_IN_STEP));
      return planted;
    }
    if (where === 'cleanup') w.defer(() => { plant(); });
    if (where === 'cleanup-work') w.defer(async () => { await Promise.resolve().then(plant); });
    if (where === 'leftover') void new Promise((res) => { release = () => res(undefined); }).then(plant);
  });
  r.define(/^the counter is shown$/, async () => {
    const where = env.TIMER_IN;
    if (where === 'shown' || where === 'both') plant();
    if (where === 'leftover') { release(); await Promise.resolve(); await Promise.resolve(); }
  });
}

/** The user code of the test file around the call (see suite.fixture.js). */
function userCode() {
  if (env.TIMER_IN === 'load') plant();
  if (env.WORKER && env.WORKER_IN === 'load') startWorker();
}

/** The test file's own end hook (row 11): clear every timer planted. */
function clearPlanted() {
  for (const p of planted) p.clear();
}

module.exports = { define, userCode, clearPlanted };
