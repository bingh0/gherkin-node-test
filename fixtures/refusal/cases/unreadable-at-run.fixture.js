// @ts-check
'use strict';
// Fixture for test/unreadable-handler.test.js (D11), spawned on the runtime running
// that suite and never auto-discovered. `define` refuses a handler whose parameters
// cannot be read; this registry's lookup is replaced so that one reaches the guard
// when the step runs anyway. The guard refuses it there too, naming no place.
const isBun = !!process.versions.bun;
const { test } = require(isBun ? 'bun:test' : 'node:test');
const { StepRegistry, executeSteps } = require('../../../index');

test('a handler the registry did not check reaches the guard', async () => {
  const reg = new StepRegistry();
  reg.define(/^I add (\d+)$/, (/** @type {any} */ _w, /** @type {string} */ _n) => {});
  const lookup = reg.find.bind(reg);
  reg.find = (text) => {
    const found = lookup(text);
    return found && { ...found, fn: /** @type {any} */ (Math.max) };
  };
  await executeSteps([{ keyword: 'When', text: 'I add 5', line: 1 }], reg);
  console.log('gnt-fixture: the unread handler ran');
});
