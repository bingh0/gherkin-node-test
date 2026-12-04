// @ts-check
'use strict';
// Unit 18, stage 2 (D163, D151): on vitest with the reporter, a manifest is placed once the WHOLE run has ended (the
// reporter's exit hook), not at the hook that tells the run's end (`onTestRunEnd`): a failure that vitest learns of
// after that hook (a worker's error that arrives late) withholds it, the run is red, an older manifest stays and no
// pending file is left. Measured: a worker that throws after its test file ended is gone before vitest's pool ends the
// run, so on an idle machine the late error is lost with it; the window is the few milliseconds under load. This
// file builds the late failure by construction: a reporter that extends the runner's and, after the runner's own
// onTestRunEnd, hands vitest an unhandled error through the same channel a worker's error takes (`state.catchError`,
// what `onUnhandledError` of the worker's rpc calls). It does not depend on load.
const test = require('node:test');
const assert = require('node:assert');
const { runCase, ROOT } = require('../fixtures/needs/spawn');

const MANIFEST = 'features/run-manifest.ndjson';
const PENDING = `${MANIFEST}.pending`;
const OLD = '{"run-manifest":1}\n{"file":"old.feature","title":"an older account","status":"passed"}\n';
const REPORTER = JSON.stringify(`${ROOT}/vitest-reporter.mjs`);
const LATE = `import Base from ${REPORTER};
export default class Late extends Base {
  async onTestRunEnd(...args) {
    await super.onTestRunEnd(...args);
    this.vitest.state.catchError({ name: 'Error', message: 'late failure' }, 'Unhandled Error');
  }
}
`;
const FEATURE = 'Feature: Last\n  Scenario: the last scenario\n    Given a thing\n';
const CALL = `runFeatures('features', { last: (reg) => { reg.define(/^a thing$/, () => {}); } }, { manifest: ${JSON.stringify(MANIFEST)} });\n`;
const LIMIT = { timeout: 280000 };

/** @param {Record<string, any>} more */
const kase = (more) => ({ features: { 'last.feature': FEATURE }, files: { [MANIFEST]: OLD, 'late-reporter.mjs': LATE }, body: CALL, read: [MANIFEST, PENDING], ...more });

test('vitest: a failure that lands after the run-end hook withholds the manifest, the older one stays, no pending file', LIMIT, () => {
  const r = runCase('vitest', kase({ reporter: 'late-reporter.mjs' }));
  assert.ok(r.status !== 0 && r.status !== null, `must be red:\n${r.out}`);
  assert.strictEqual(r.read[MANIFEST], OLD, `the older manifest stays byte for byte:\n${r.out}`);
  assert.strictEqual(r.read[PENDING], null, `no pending file is left:\n${r.out}`);
  assert.match(r.out, /error\[failure-outside-step\]: .*late failure.*features\/run-manifest\.ndjson/s, r.out);
});

test('vitest: the same run without the late failure places its manifest at the end of the run (control)', LIMIT, () => {
  const r = runCase('vitest', kase({ files: { [MANIFEST]: OLD } }));
  assert.strictEqual(r.status, 0, r.out);
  assert.match(String(r.read[MANIFEST]), /the last scenario/, r.out);
  assert.strictEqual(r.read[PENDING], null, r.out);
});

// Fix round after the first review (F1, F3, F4, F7). The real door of a failure after the run's end hook: a global setup
// whose teardown fails runs inside vitest's own close, after onTestRunEnd and before the process ends, with no injection.
// `exitcode` alone is the exit-code half of the late-failure test (the error count does not move); `throw` is vitest's own
// failure of the close.
const teardown = (body) => ({ 'teardown.mjs': `export default function setup() { return () => { ${body} }; }\n` });

for (const [name, body] of [['sets the exit code', 'process.exitCode = 1;'], ['throws', "throw new Error('the guard tripped');"],
  ['sets the exit code and throws', "process.exitCode = 1; throw new Error('the guard tripped');"]]) {
  test(`vitest: a global setup whose teardown ${name} after the run withholds the manifest, named, the older one stays`, LIMIT, () => {
    const r = runCase('vitest', kase({ files: { [MANIFEST]: OLD, ...teardown(body) }, globalSetup: 'teardown.mjs' }));
    assert.ok(r.status !== 0 && r.status !== null, `must be red:\n${r.out}`);
    assert.strictEqual(r.read[MANIFEST], OLD, `the older manifest stays byte for byte:\n${r.out}`);
    assert.strictEqual(r.read[PENDING], null, `no pending file is left:\n${r.out}`);
    // F7 (D166): the withheld line has a name, the one of a failure that came through no step
    assert.match(r.out, /error\[failure-outside-step\]: .*features\/run-manifest\.ndjson was withheld/s, r.out);
    assert.doesNotMatch(r.out, /after its judgement/, r.out);
  });
}

test('vitest: a global setup whose teardown does nothing places the manifest (control)', LIMIT, () => {
  const r = runCase('vitest', kase({ files: { [MANIFEST]: OLD, ...teardown('') }, globalSetup: 'teardown.mjs' }));
  assert.strictEqual(r.status, 0, r.out);
  assert.match(String(r.read[MANIFEST]), /the last scenario/, r.out);
});

test('vitest: a problem of one directory (the reporter\'s own red) withholds that directory only; the clean directory places (F1)', LIMIT, () => {
  // The path as a string of JavaScript (JSON.stringify): a Windows path holds backslashes.
  const needs = `const { need } = require(${JSON.stringify(`${ROOT}/index.js`)});\n`;
  const r = runCase('vitest', {
    features: {},
    files: {
      'a/features/a.feature': 'Feature: A\n  Scenario: a one\n    Given a thing\n', 'b/features/b.feature': 'Feature: B\n  Scenario: b one\n    Given a thing\n',
      'a/run-manifest.ndjson': OLD, 'b/run-manifest.ndjson': OLD,
      // the needs declare "sandbox" and no scenario of a/ uses it: the reporter's own `unused-need` for the shard directory a/
      'needs.cjs': needs + `module.exports = [ need('sandbox', 'a sandbox to run in', () => true) ];\n`,
    },
    body: '',
    entries: {
      a: `runFeatures('a/features', { a: (reg) => { reg.define(/^a thing$/, () => {}); } }, { only: ['a'], needs: require('./needs.cjs'), manifest: 'a/run-manifest.ndjson' });\n`,
      b: `runFeatures('b/features', { b: (reg) => { reg.define(/^a thing$/, () => {}); } }, { manifest: 'b/run-manifest.ndjson' });\n`,
    },
    read: ['a/run-manifest.ndjson', 'b/run-manifest.ndjson'],
  });
  assert.ok(r.status !== 0 && r.status !== null, `must be red (unused-need):\n${r.out}`);
  assert.match(r.out, /error\[unused-need\]/, r.out);
  assert.strictEqual(r.read['a/run-manifest.ndjson'], OLD, `a/ keeps its older manifest:\n${r.out}`);
  assert.match(String(r.read['b/run-manifest.ndjson']), /b one/, `b/ is placed:\n${r.out}`);
  assert.doesNotMatch(r.out, /withheld/, r.out);
});

// Second read of unit 18, 1.3: a late failure names the manifests that WAITED (and are withheld by it), not a directory that
// was already withheld by its own problem (unused-need): that one's line is the first, and it stays the only one.
test('vitest: a late failure does not name a directory that its own problem had already withheld', LIMIT, () => {
  const needs = `const { need } = require(${JSON.stringify(`${ROOT}/index.js`)});\nmodule.exports = [ need('sandbox', 'a sandbox to run in', () => true) ];\n`;
  const r = runCase('vitest', {
    features: {},
    reporter: 'late-reporter.mjs',
    files: {
      'late-reporter.mjs': LATE, 'needs.cjs': needs,
      'a/features/a.feature': 'Feature: A\n  Scenario: a one\n    Given a thing\n', 'b/features/b.feature': 'Feature: B\n  Scenario: b one\n    Given a thing\n',
      'a/run-manifest.ndjson': OLD, 'b/run-manifest.ndjson': OLD,
    },
    body: '',
    entries: {
      a: `runFeatures('a/features', { a: (reg) => { reg.define(/^a thing$/, () => {}); } }, { only: ['a'], needs: require('./needs.cjs'), manifest: 'a/run-manifest.ndjson' });\n`,
      b: `runFeatures('b/features', { b: (reg) => { reg.define(/^a thing$/, () => {}); } }, { manifest: 'b/run-manifest.ndjson' });\n`,
    },
    read: ['a/run-manifest.ndjson', 'b/run-manifest.ndjson'],
  });
  assert.ok(r.status !== 0 && r.status !== null, `must be red:\n${r.out}`);
  assert.strictEqual(r.read['a/run-manifest.ndjson'], OLD, r.out);
  assert.strictEqual(r.read['b/run-manifest.ndjson'], OLD, `b/ is withheld by the late failure:\n${r.out}`);
  assert.match(r.out, /late failure.*b\/run-manifest\.ndjson was withheld/s, r.out);
  assert.doesNotMatch(r.out, /late failure[^\n]*a\/run-manifest\.ndjson was withheld/, `a/ was withheld by its own problem, not by the late failure:\n${r.out}`);
});
