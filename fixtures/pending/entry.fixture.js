// @ts-check
'use strict';
// The fixture of pending timers through the lower-level entry points (unit 10,
// item 10), spawned by test/pending-timers-end.test.js on Node, Bun and Deno;
// never auto-discovered. ENTRY names the entry point:
//   runFeatureFile | runFeature (with parseFeature) | executeSteps (inside a
//   test of the file's own) | bindRunner (runFeatures through a wrapper of
//   the runtime's own test function: another runner to the runner)
//   describe-two (second read of unit 10, 3.4: runFeatureFile twice, each
//   inside a describe of its own, the first over quiet/, which leaves nothing)
//   | describe-one (runFeatures inside one describe)
// The step of "the counter is saved" sets a timer as define.js says (TIMER_IN,
// TIMER_MS, TIMER_UNREF).
const path = require('node:path');
const fs = require('node:fs');
const gnt = require('../../index');
const { define } = require('./define');

const isBun = !!process.versions.bun;
const runner = isBun ? require('bun:test') : require('node:test');
const file = path.join(__dirname, 'counter', 'counter.feature');
const registry = () => { const r = new gnt.StepRegistry(); define(r); return r; };
const entry = process.env.ENTRY;
if (entry === 'runFeatureFile') gnt.runFeatureFile(file, registry());
else if (entry === 'runFeature') gnt.runFeature(gnt.parseFeature(fs.readFileSync(file, 'utf8'), file), registry());
else if (entry === 'executeSteps') {
  runner.test('the steps of "the counter is saved", run by executeSteps', async () => {
    const parsed = gnt.parseFeature(fs.readFileSync(file, 'utf8'), file);
    await gnt.executeSteps(parsed.scenarios[0].steps, registry());
  });
} else if (entry === 'bindRunner') {
  const own = /** @type {any} */ ((/** @type {string} */ n, /** @type {any} */ f) => runner.test(n, f));
  own.skip = runner.test.skip;
  own.todo = runner.test.todo;
  gnt.bindRunner(own).runFeatureFile(file, registry());
} else if (entry === 'describe-two') {
  const quiet = new gnt.StepRegistry().define(/^nothing is left$/, () => {});
  runner.describe('first', () => { gnt.runFeatureFile(path.join(__dirname, 'quiet', 'quiet.feature'), quiet); });
  runner.describe('second', () => { gnt.runFeatureFile(file, registry()); });
} else if (entry === 'describe-one') {
  const manifest = process.env.MANIFEST ? { manifest: process.env.MANIFEST } : {};
  runner.describe('only', () => { gnt.runFeatures(path.join(__dirname, 'counter'), { counter: define }, manifest); });
} else throw new Error(`fixtures/pending: unknown ENTRY ${entry}`);
