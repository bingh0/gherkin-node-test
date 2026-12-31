// @ts-check
'use strict';
// test/bun-bound-runner.test.js -- D164 (unit 18): on Bun a full run with a manifest goes through the check whatever
// runner is bound with bindRunner. Real runs: fixtures/bun-check/drive.js makes each project in the system's temporary
// folder and starts Bun there.
//   - a runner bound to a wrapper of bun:test's test function: placed by the check, byte for byte what the own runner
//     places; without the check, no-bun-check, the older manifest kept, no pending file;
//   - a runner bound in a plain Bun program (`bun file.js`): the check cannot see it, so it places nothing in-process.
const test = require('node:test');
const assert = require('node:assert');
const { drive } = require('../fixtures/bun-check/client.js');

const SLOW = { timeout: 120000 };
const COUNTER = 'Feature: counter\n  Scenario: the counter is saved\n    Given a bound step\n';
const SEED = '{"run-manifest":1}\n{"file":"seed.feature","title":"already here","status":"passed"}\n';
const CALL = "const path = require('node:path');\nconst gnt = require('$INDEX');\n";
const DEFINERS = '{ counter: (reg) => { reg.define(/^a bound step$/, () => {}); } }';
const OPTS = "{ manifest: path.join(__dirname, 'run-manifest.ndjson') }";
/** A runner bound to a function other than bun:test's own test function, one that still registers real Bun tests. */
const WRAPPED = `${CALL}const bun = require('bun:test');\n`
  + "const wrapper = Object.assign((title, fn) => bun.test(title, fn), { skip: bun.test.skip, todo: bun.test.todo });\n"
  + `gnt.bindRunner(wrapper).runFeatures(path.join(__dirname, 'features'), ${DEFINERS}, ${OPTS});\n`;
/** The same call with bun:test's own test function bound: the reference the wrapper's manifest must equal. */
const OWN = `${CALL}const bun = require('bun:test');\n`
  + `gnt.bindRunner(bun.test).runFeatures(path.join(__dirname, 'features'), ${DEFINERS}, ${OPTS});\n`;
/** A stub bound in a plain Bun program: bodies run by hand, no bun:test. */
const PLAIN = `${CALL}const bodies = [];\n`
  + "const t = (title, fn) => { bodies.push({ title, fn }); };\nt.skip = () => {}; t.todo = () => {};\n"
  + `gnt.bindRunner(t).runFeatures(path.join(__dirname, 'features'), ${DEFINERS}, ${OPTS});\n`
  + "(async () => { const failed = []; for (const b of bodies) { try { await b.fn(); } catch (e) { failed.push(String(e.message)); } }\n"
  + "  console.log('PLAIN-RESULT ' + JSON.stringify(failed)); })();\n";

test('D164: a runner bound to a wrapper of bun:test\'s test goes through the check: placed, byte for byte what the own runner places', SLOW, () => {
  const r = drive({ files: { 'features/counter.feature': COUNTER, 'wrapped.test.js': WRAPPED, 'run-manifest.ndjson': SEED },
    actions: [{ do: 'check' }], read: ['run-manifest.ndjson', 'run-manifest.ndjson.pending'] });
  const own = drive({ files: { 'features/counter.feature': COUNTER, 'own.test.js': OWN, 'run-manifest.ndjson': SEED },
    actions: [{ do: 'check' }], read: ['run-manifest.ndjson', 'run-manifest.ndjson.pending'] });
  const [run] = r.results;
  assert.strictEqual(run.status, 0, run.out);
  assert.match(String(run.files['run-manifest.ndjson']), /"title":"the counter is saved","status":"passed"/);
  assert.strictEqual(run.files['run-manifest.ndjson.pending'], null, 'no pending file is left');
  assert.strictEqual(run.files['run-manifest.ndjson'], own.results[0].files['run-manifest.ndjson']);
});

test('D164: a runner bound to a wrapper, with no check: red with no-bun-check, nothing placed, the older manifest kept, no pending file', SLOW, () => {
  const r = drive({ files: { 'features/counter.feature': COUNTER, 'wrapped.test.js': WRAPPED, 'run-manifest.ndjson': SEED },
    actions: [{ do: 'bun' }], read: ['run-manifest.ndjson', 'run-manifest.ndjson.pending'] });
  const [run] = r.results;
  assert.notStrictEqual(run.status, 0, run.out);
  assert.match(run.out, /error\[no-bun-check\]: on Bun the manifest run-manifest\.ndjson is put in place only by the check/);
  assert.strictEqual(run.files['run-manifest.ndjson'], SEED);
  assert.strictEqual(run.files['run-manifest.ndjson.pending'], null);
});

test('D164: a runner bound in a plain Bun program (no bun test, so no check can see it): no-bun-check, nothing placed, no pending file', SLOW, () => {
  const r = drive({ files: { 'features/counter.feature': COUNTER, 'plain.js': PLAIN, 'run-manifest.ndjson': SEED },
    actions: [{ do: 'bun run', args: ['plain.js'] }], read: ['run-manifest.ndjson', 'run-manifest.ndjson.pending'] });
  const [run] = r.results;
  assert.match(run.out, /PLAIN-RESULT \[.*no-bun-check/s, run.out);
  assert.strictEqual(run.files['run-manifest.ndjson'], SEED);
  assert.strictEqual(run.files['run-manifest.ndjson.pending'], null);
});

test('unit 39: a runner bound in a plain Bun program, a manifest asked for and a timer left pending: red with pending-timer, and Bun\'s refusal of an end hook outside `bun test` does not reach the scenario\'s caller', SLOW, () => {
  const r = drive({ files: { 'features/counter.feature': COUNTER, 'plain.js': PLAIN.replace('() => {}); } }', '() => { setTimeout(() => {}, 60000).unref(); }); } }'), 'run-manifest.ndjson': SEED },
    actions: [{ do: 'bun run', args: ['plain.js'] }], read: ['run-manifest.ndjson'] });
  const [run] = r.results;
  assert.notStrictEqual(run.status, 0, run.out);
  assert.match(run.out, /error\[pending-timer\]/);
  assert.doesNotMatch(run.out, /outside of the test runner/);
  assert.match(run.out, /PLAIN-RESULT /);
  assert.strictEqual(run.files['run-manifest.ndjson'], SEED);
});
