// @ts-check
'use strict';
// Fixture for test/unreadable-handler.test.js (D11, D148), spawned on the runtime
// running that suite and never auto-discovered. The test file registers a test of its
// own (on Deno an error that leaves a loading file after that is swallowed), then binds
// "I add" to a handler whose parameters cannot be read, chosen by GNT_FIXTURE_HANDLER:
// bound, proxy or native. The definition is refused; nothing after it runs. With
// GNT_FIXTURE_CATCH=1 the definer catches the refusal and goes on: the run is red
// from the record all the same (D148).
const path = require('node:path');
const isBun = !!process.versions.bun;
const { test } = require(isBun ? 'bun:test' : 'node:test');
const { runFeatures } = require('../../../index');

const plain = (/** @type {any} */ w, /** @type {string} */ n) => { w.count += Number(n); };
/** @type {Record<string, Function>} */
const HANDLERS = { bound: plain.bind(null), proxy: new Proxy(plain, {}), native: Math.max };
const handler = HANDLERS[String(process.env.GNT_FIXTURE_HANDLER)];
if (!handler) throw new Error(`GNT_FIXTURE_HANDLER must be one of ${Object.keys(HANDLERS).join(', ')}`);

test('a test of its own', () => {});

runFeatures(path.join(__dirname, '..', 'counter'), {
  counter: (reg) => {
    reg.define(/^the counter is (\d+)$/, (w, n) => { w.count = Number(n); });
    console.log('gnt-fixture: reached the unreadable handler');
    if (process.env.GNT_FIXTURE_CATCH !== '1') reg.define(/^I add (\d+)$/, /** @type {any} */ (handler));
    else try { reg.define(/^I add (\d+)$/, /** @type {any} */ (handler)); } catch { console.log('gnt-fixture: caught the refusal'); }
    console.log('gnt-fixture: defined the unreadable handler');
  },
});
console.log('gnt-fixture: the test file loaded past the runFeatures call');
