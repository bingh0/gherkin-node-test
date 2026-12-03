// @ts-check
'use strict';
// Unit 18, stage 1 (D165, D21): a run in which every scenario is unmet on this host is red with `all-unmet` and places
// no manifest on any runtime: an older manifest stays byte for byte and no pending file is left. Measured on the start
// commit of the unit: Node, Deno and vitest placed the manifest (one `unmet` row); Bun placed nothing but left a pending
// file and added the check's own line (bun-exit-disagrees). The signed scenario (@D165) binds the whole-call run on the
// four runtimes; this file holds what it does not: the shard shape on vitest, the vitest entry without the reporter, a
// call that holds unmet scenarios beside held ones, and the controls that show a run with one scenario that runs still
// places its manifest with the unmet row (so that the withholding is not a blanket one).
const test = require('node:test');
const assert = require('node:assert');
const { runCase, RUNTIMES, ROOT } = require('../fixtures/needs/spawn');

const INDEX = JSON.stringify(`${ROOT}/index.js`);
const MANIFEST = 'features/run-manifest.ndjson';
const PENDING = `${MANIFEST}.pending`;
const OLD = '{"run-manifest":1}\n{"file":"old.feature","title":"an older account","status":"passed"}\n';
const NEEDS = `'use strict';\nconst { need } = require(${INDEX});\nmodule.exports = [need('sandbox', 'These scenarios start a sandbox.', () => false)];\n`;
/** @param {boolean} beside */
const CALL = (beside) => `runFeatures('features', { sandbox: (reg) => { reg.define(/^a thing$/, () => {}); }${beside ? ', beside: (reg) => { reg.define(/^a thing$/, () => {}); }' : ''} }, { needs: require('./needs.js'), manifest: ${JSON.stringify(MANIFEST)} });\n`;
const LIMIT = { timeout: 280000 };
const UNMET = 'Feature: Sandboxed runs\n  @needs:sandbox\n  Scenario: a sandboxed run is confined\n    Given a thing\n  @needs:sandbox\n  Scenario: the counter is saved\n    Given a thing\n';
const BESIDE = 'Feature: Beside\n  Scenario: a plain scenario runs\n    Given a thing\n';

/** @param {Record<string, string>} features @param {Record<string, any>} [more] */
const kase = (features, more = {}) => ({ features, files: { 'needs.js': NEEDS, [MANIFEST]: OLD }, body: CALL(Object.keys(features).includes('beside.feature')), read: [MANIFEST, PENDING], ...more });

/** @param {any} r @param {string} rt */
function placesNothing(r, rt) {
  assert.ok(r.status !== 0 && r.status !== null, `${rt} must be red:\n${r.out}`);
  assert.match(r.out, /error\[all-unmet\]: /, rt);
  assert.strictEqual(r.read[MANIFEST], OLD, `${rt}: the older manifest stays byte for byte:\n${r.out}`);
  const pending = r.pending ? r.pending[MANIFEST] : r.read[PENDING];
  assert.strictEqual(pending, null, `${rt}: no pending file is left:\n${r.out}`);
}

for (const rt of RUNTIMES) {
  test(`${rt}: every scenario unmet places no manifest, leaves the older one and no pending file`, LIMIT, () => {
    placesNothing(runCase(rt, kase({ 'sandbox.feature': UNMET })), rt);
  });
  test(`${rt}: unmet beside a scenario that runs still places its manifest, with the unmet rows (control)`, LIMIT, () => {
    const r = runCase(rt, kase({ 'sandbox.feature': UNMET, 'beside.feature': BESIDE }));
    assert.strictEqual(r.status, 0, `${rt}:\n${r.out}`);
    const rows = String(r.read[MANIFEST]).trim().split('\n').slice(1).map((l) => JSON.parse(l)).map((x) => `${x.title}:${x.status}`).sort();
    assert.deepStrictEqual(rows, ['a plain scenario runs:passed', 'a sandboxed run is confined:unmet', 'the counter is saved:unmet'], `${rt}:\n${r.out}`);
  });
}

test('vitest without the reporter: every scenario unmet places no manifest (the entry judges it itself)', LIMIT, () => {
  const r = runCase('vitest', kase({ 'sandbox.feature': UNMET }, { noReporter: true }));
  assert.ok(r.status !== 0 && r.status !== null, r.out);
  assert.strictEqual(r.read[MANIFEST], OLD, r.out);
  assert.strictEqual(r.read[PENDING], null, r.out);
});

/** Three feature files, one test file each (shards), with the need tag on the features named. @param {number[]} tagged */
function shards(tagged) {
  /** @type {Record<string, string>} */ const features = {};
  /** @type {Record<string, string>} */ const entries = {};
  for (let i = 1; i <= 3; i += 1) {
    features[`f${i}.feature`] = `Feature: F${i}\n${tagged.includes(i) ? '  @needs:sandbox\n' : ''}  Scenario: s${i}\n    Given a thing\n`;
    entries[`f${i}`] = `runFeatures('features', { f${i}: (reg) => { reg.define(/^a thing$/, () => {}); } }, { only: ['f${i}'], needs: require('./needs.js'), manifest: ${JSON.stringify(MANIFEST)} });\n`;
  }
  return { features, entries, files: { 'needs.js': NEEDS, [MANIFEST]: OLD }, body: '', read: [MANIFEST, PENDING] };
}

test('vitest, three shards of one directory, every scenario unmet: no manifest, the older one stays, no pending file', LIMIT, () => {
  placesNothing(runCase('vitest', shards([1, 2, 3])), 'vitest shards');
});
test('vitest, three shards, one of them unmet beside two that run: the manifest is placed with the unmet row (control)', LIMIT, () => {
  const r = runCase('vitest', shards([2]));
  assert.strictEqual(r.status, 0, r.out);
  const rows = String(r.read[MANIFEST]).trim().split('\n').slice(1).map((l) => JSON.parse(l)).map((x) => `${x.title}:${x.status}`).sort();
  assert.deepStrictEqual(rows, ['s1:passed', 's2:unmet', 's3:passed'], r.out);
});
