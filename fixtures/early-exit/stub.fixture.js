// @ts-check
'use strict';
// A process that runs a failing suite through a stub test function, in-process,
// the way the runner's own tests do, and then ends by itself with 0: not a run
// of its own, so nothing ended early. Spawned by test/early-exit.test.js with
// plain `node`; never auto-discovered.
const path = require('node:path');
const { bindRunner } = require('../../index');
const { define } = require('./define');

/** @type {(() => any)[]} */
const bodies = [];
const t = /** @type {any} */ (Object.assign((/** @type {string} */ _title, /** @type {() => any} */ fn) => { bodies.push(fn); }, { skip() {}, todo() {} }));
bindRunner(t).runFeatures(path.join(__dirname, 'counter'), { counter: define });
(async () => {
  for (const b of bodies) { try { await b(); } catch { /* the failing scenario fails on purpose */ } }
  console.log(`stub run done: ${bodies.length} bodies`);
})();
