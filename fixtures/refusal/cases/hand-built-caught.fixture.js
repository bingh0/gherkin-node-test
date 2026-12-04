// @ts-check
'use strict';
// Fixture (spawned by test/refusal-frame.test.js under the runtime running
// that suite; never auto-discovered). F1/F2: a registry built by hand whose refusal the test file catches; it prints how many definitions the registry holds afterwards.
const isBun = !!process.versions.bun;
const { test } = require(isBun ? 'bun:test' : 'node:test');
const { StepRegistry } = require('../../../index');

test('a test of its own', () => {});
const reg = new StepRegistry();
try { reg.define(/^the counter is (\d+)$/g, () => {}); } catch { /* swallowed on purpose */ }
console.log(`gnt-fixture: definitions held after the refusal: ${reg.steps.length}`);
