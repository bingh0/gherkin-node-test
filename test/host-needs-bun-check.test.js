// @ts-check
'use strict';
// Unit 12, the merge with unit 11: the first time the Bun check's join meets
// real `unmet` rows (unit 11 tested the status with a hand-written pending
// file). Each row runs a real Bun run through the check (gnt-bun-test,
// bun-check.js) in a project made outside the repository by unit 11's driver
// (fixtures/needs/spawn.js, route 'check'), and where it says "what Node
// writes", the same case on Node beside it.
const test = require('node:test');
const assert = require('node:assert');
const { runCase, ROOT } = require('../fixtures/needs/spawn');

const INDEX = JSON.stringify(`${ROOT}/index.js`);
const EXPLAINED = 'These scenarios start a sandbox, and this host cannot make one.';
const LIMIT = { timeout: 290000 };
const MANIFEST = 'features/run-manifest.ndjson';
const OLD = '{"run-manifest":1}\n{"file":"old.feature","title":"an older account","status":"passed"}\n';
const PASSING = `{ sandbox: (reg) => { reg.define(/^a thing$/, () => {}); } }`;
const FAILING = `{ sandbox: (reg) => { reg.define(/^a thing$/, () => { throw new Error('the steps fail'); }); } }`;
const FEATURE = (/** @type {string[]} */ tags) => `Feature: Sandboxed\n${tags.map((t) => `  ${t}\n`).join('')}  Scenario: a sandboxed run is confined\n    Given a thing\n`;
const COUNTER = `  Scenario: the counter is saved\n    Given a thing\n`;
const needsFile = (/** @type {string} */ answer) => `'use strict';\nconst { need } = require(${INDEX});\nmodule.exports = [\n  need('sandbox', ${JSON.stringify(EXPLAINED)}, () => ${answer}),\n];\n`;
const call = (/** @type {string} */ define, /** @type {string} */ opts = '') =>
  `runFeatures('features', ${define}, { needs: require('./needs.cjs'), manifest: ${JSON.stringify(MANIFEST)}${opts} });\n`;
/** A case seeded with the older manifest. @param {string} feature @param {string} answer @param {string} body */
const seeded = (feature, answer, body) => ({ features: { 'sandbox.feature': feature }, files: { 'needs.cjs': needsFile(answer), [MANIFEST]: OLD }, body, read: [MANIFEST] });
/** @typedef {import('../fixtures/needs/spawn').Runtime} Runtime */
/** @param {Runtime} rt @param {import('../fixtures/needs/spawn').Case} c */
const run = (rt, c) => ({ rt, ...runCase(rt, c) });

test('unmet rows beside passed ones, and a need tag beside @skip and @todo: the check places the manifest, byte for byte what Node writes', LIMIT, () => {
  const rows = [
    ['unmet beside passed', seeded(FEATURE(['@needs:sandbox']) + COUNTER, 'false', call(PASSING)), 'unmet'],
    ['@skip, need lacking', seeded(FEATURE(['@needs:sandbox', '@skip']) + COUNTER, 'false', call(PASSING)), 'unmet'],
    ['@todo, need lacking', seeded(FEATURE(['@needs:sandbox', '@todo']) + COUNTER, 'false', call(PASSING)), 'unmet'],
    ['@skip, need had', seeded(FEATURE(['@needs:sandbox', '@skip']) + COUNTER, 'true', call(PASSING)), 'skipped'],
    // No second scenario here: the one definer fails every step.
    ['@todo, need had, steps failing', seeded(FEATURE(['@needs:sandbox', '@todo']), 'true', call(FAILING)), 'todo'],
  ];
  for (const [label, c, status] of /** @type {[string, any, string][]} */ (rows)) {
    const node = run('Node', c);
    const bun = run('Bun', c);
    assert.strictEqual(node.status, 0, `${label}, Node:\n${node.out}`);
    assert.strictEqual(bun.status, 0, `${label}, Bun:\n${bun.out}`);
    assert.match(node.read[MANIFEST] ?? '', new RegExp(`"title":"a sandboxed run is confined","status":"${status}"`), `${label}, Node`);
    assert.strictEqual(bun.read[MANIFEST], node.read[MANIFEST], `${label}: the check places what Node writes:\n${bun.out}`);
    assert.strictEqual(bun.pending?.[MANIFEST], null, `${label}: the check removes the pending file once it has placed`);
  }
});

test('an all-unmet run, on Node and on Bun through the check: red by all-unmet, no manifest placed, the older one byte for byte, no pending file (D165, D21)', LIMIT, () => {
  const c = { ...seeded(FEATURE(['@needs:sandbox']), 'false', call(PASSING)), read: [MANIFEST, `${MANIFEST}.pending`] };
  const node = run('Node', c);
  const bun = run('Bun', c);
  for (const r of [node, bun]) {
    assert.strictEqual(r.status, 1, `${r.rt}:\n${r.out}`);
    assert.match(r.out, /error\[all-unmet\]: no scenario ran in "features": 1 scenario\(s\) need what this host lacks \(sandbox\)/, r.rt);
    assert.strictEqual(r.read[MANIFEST], OLD, `${r.rt}: the older manifest is kept byte for byte (D165, D21):\n${r.out}`);
  }
  // Node leaves no pending file (read from the folder); Bun's is read through the check's record of it.
  assert.strictEqual(node.read[`${MANIFEST}.pending`], null, node.out);
  assert.strictEqual(bun.pending?.[MANIFEST], null, `no pending file is left as this run's record:\n${bun.out}`);
  // Unit 12 had the check add its own line (bun-exit-disagrees) to this run; the runner now says it withheld, so the check says nothing of its own.
  assert.ok(!/error\[(bun-[a-z-]+|unplaced-manifest|no-bun-check)\]/.test(bun.out), `the check adds no line:\n${bun.out}`);
});

test('a Bun run red by unused-need, undeclared-need or host-lacks-need: no manifest of the run, the older one byte for byte (D21); the check adds no line of its own', LIMIT, () => {
  const rows = [
    ['unused-need', seeded(FEATURE([]) + COUNTER, 'true', call(PASSING))],
    ['undeclared-need', seeded(FEATURE(['@needs:other']) + COUNTER, 'true', call(PASSING))],
    ['host-lacks-need', seeded(FEATURE(['@needs:sandbox']) + COUNTER, 'false', call(PASSING, ', everyNeedMet: true'))],
  ];
  for (const [name, c] of /** @type {[string, any][]} */ (rows)) {
    const bun = run('Bun', c);
    assert.notStrictEqual(bun.status, 0, `${name}:\n${bun.out}`);
    assert.match(bun.out, new RegExp(`error\\[${name}\\]: `), name);
    assert.strictEqual(bun.read[MANIFEST], OLD, `${name}: the older manifest is kept byte for byte:\n${bun.out}`);
    assert.strictEqual(bun.pending?.[MANIFEST], null, `${name}: no pending file is written:\n${bun.out}`);
    // An absence, guarded: the check's own line is shown in this file by the rows of the other bun-* refusals
    assert.ok(!/error\[(bun-[a-z-]+|unplaced-manifest|no-bun-check)\]/.test(bun.out), `${name}: the check says nothing of its own:\n${bun.out}`);
  }
});

test('two test files that call one directory with one manifest, with unmet rows: nothing placed; bun-shared-manifest where Bun runs them in two processes', LIMIT, () => {
  const body = call(PASSING);
  const c = { features: { 'sandbox.feature': FEATURE(['@needs:sandbox']) + COUNTER },
    files: { 'needs.cjs': needsFile('false'), [MANIFEST]: OLD }, entries: { counter: body, ledger: body }, body: '', read: [MANIFEST] };
  // One Bun process (the default): the runner's own guard of 0.12.1 ("one path per runFeatures call") fails a test in
  // the second file first, which no pending file explains: bun-exit-disagrees.
  const one = run('Bun', c);
  assert.strictEqual(one.status, 1, one.out);
  assert.match(one.out, /is already the manifest of the runFeatures call for "features"/, one.out);
  assert.match(one.out, /error\[bun-exit-disagrees\]: Bun ended with code 1, and its report shows a failure of "run manifest: one path per runFeatures call"/, one.out);
  assert.strictEqual(one.read[MANIFEST], OLD, `the older manifest is kept byte for byte:\n${one.out}`);
  // --parallel: each file in a process of its own, both green; only the check sees the two claims.
  const two = run('Bun', { ...c, args: ['--parallel'] });
  assert.strictEqual(two.status, 1, two.out);
  assert.match(two.out, /error\[bun-shared-manifest\]: the test files counter\.test\.js and ledger\.test\.js of this run both asked for the manifest features\/run-manifest\.ndjson/, two.out);
  assert.strictEqual(two.read[MANIFEST], OLD, `the older manifest is kept byte for byte:\n${two.out}`);
});
