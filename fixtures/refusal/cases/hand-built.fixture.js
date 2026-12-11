// @ts-check
'use strict';
// Fixture (spawned by test/refusal-frame.test.js under the runtime running
// that suite; never auto-discovered). F1: a registry built by hand, refused at load after the file registered a test of its own.
const isBun = !!process.versions.bun;
const { test } = require(isBun ? 'bun:test' : 'node:test');
const { StepRegistry } = require('../../../index');

test('a test of its own', () => {});
const reg = new StepRegistry();
reg.define(/^the counter is (\d+)$/g, () => {});
