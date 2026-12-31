// @ts-check
'use strict';
// Unit 12, fix round after the first review: each test reproduces one finding of
// scope/0.13/reviews/unit-12-ladder.md (named F1, F2, F4, S2, S3, S4, S6, S7).
const test = require('node:test');
const assert = require('node:assert');
const { runCase, RUNTIMES, ROOT } = require('../fixtures/needs/spawn');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const INDEX = JSON.stringify(`${ROOT}/index.js`);
const EXPLAINED = 'These scenarios start a sandbox, and this host cannot make one.';
const LIMIT = { timeout: 290000 };
const MANIFEST = 'features/run-manifest.ndjson';
const OLD = '{"run-manifest":1}\n{"file":"old.feature","title":"an older account","status":"passed"}\n';
const DEFINE = `{ sandbox: (reg) => { reg.define(/^a thing$/, () => {}); } }`;
const FEATURE = (/** @type {string[]} */ tags) => `Feature: Sandboxed\n${tags.map((t) => `  ${t}\n`).join('')}  Scenario: a sandboxed run is confined\n    Given a thing\n`;
const COUNTER = `  Scenario: the counter is saved\n    Given a thing\n`;
const head = `'use strict';\nconst { need } = require(${INDEX});\n`;
/** @typedef {import('../fixtures/needs/spawn').Runtime} Runtime */
const run = (/** @type {Runtime} */ rt, /** @type {import('../fixtures/needs/spawn').Case} */ c) => runCase(rt, { read: [MANIFEST], ...c });

test('F1: one need declared twice in one file, with different text or answer, is duplicate-need on each runtime (D146, D50)', LIMIT, () => {
  const files = {
    // (a) different explanation and check, one file
    'a.cjs': `${head}module.exports = {\n  a: [need('sandbox', ${JSON.stringify(EXPLAINED)}, () => false)],\n  b: [need('sandbox', 'These scenarios need a sandbox tool on the path of this host.', () => true)],\n};\n`,
    // (b) the same text and the same check source, answering differently
    'b.cjs': `${head}const BIN = false;\nrequire('./b-other.cjs');\nmodule.exports = [need('sandbox', ${JSON.stringify(EXPLAINED)}, () => BIN)];\n`,
    'b-other.cjs': `${head}const BIN = true;\nmodule.exports = [need('sandbox', ${JSON.stringify(EXPLAINED)}, () => BIN)];\n`,
  };
  const body = (/** @type {string} */ list) => `runFeatures('features', ${DEFINE}, { needs: ${list} });\n`;
  for (const rt of RUNTIMES) {
    for (const list of ["require('./a.cjs').a", "require('./b.cjs')"]) {
      const r = run(rt, { features: { 'sandbox.feature': FEATURE(['@needs:sandbox']) + COUNTER }, files, body: body(list) });
      assert.notStrictEqual(r.status, 0, `${rt} ${list}:\n${r.out}`);
      assert.match(r.out, /error\[duplicate-need\]/, `${rt} ${list}`);
    }
  }
});

test('F1: a need declared again with the same text and answer (a factory, a loop) is one declaration; a later load of the same file may declare it anew', LIMIT, () => {
  // In a subprocess: a refusal on record turns the process red, and here the refusals are the subject.
  const script = `${head}const out = [];\n`
    + `const same = () => need('reload-same', 'These scenarios need the same thing twice.', () => true);\n`
    + `const edited = (t, a) => need('reload-edited', t, () => a);\n`
    + `const tries = (label, fn) => { try { fn(); out.push(label + ': ok'); } catch (e) { out.push(label + ': ' + /error\\[([a-z-]+)\\]/.exec(e.message)[1]); } };\n`
    + `tries('same twice', () => { same(); same(); });\n`
    + `edited('These scenarios need the first wording.', true);\n`
    + `tries('other text, one load', () => edited('These scenarios need another wording.', true));\n`
    + `tries('other answer, one load', () => edited('These scenarios need the first wording.', false));\n`
    + `setImmediate(() => { tries('later load', () => edited('These scenarios need another wording.', false)); console.log(out.join('\\n')); process.exit(0); });\n`;
  const dir = path.join(ROOT, 'fixtures', '.manifest-out');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `reload-${process.pid}.script.cjs`);
  fs.writeFileSync(file, script);
  let r;
  try { r = spawnSync('node', [file], { encoding: 'utf8' }); } finally { fs.rmSync(file, { force: true }); }
  assert.strictEqual(r.stdout.trim(), ['same twice: ok', 'other text, one load: duplicate-need', 'other answer, one load: duplicate-need', 'later load: ok'].join('\n'), r.stderr);
});

test('F2: a run red for unused-need leaves the older manifest exactly as it is, on each runtime and on vitest shards (D21)', LIMIT, () => {
  const call = `runFeatures('features', ${DEFINE}, { needs: require('./needs.cjs'), manifest: ${JSON.stringify(MANIFEST)} });\n`;
  const files = { 'needs.cjs': `${head}module.exports = [need('sandbox', ${JSON.stringify(EXPLAINED)}, () => true)];\n`, [MANIFEST]: OLD };
  for (const rt of RUNTIMES) {
    const r = run(rt, { features: { 'sandbox.feature': FEATURE([]) + COUNTER }, files, body: call });
    assert.notStrictEqual(r.status, 0, `${rt}:\n${r.out}`);
    assert.match(r.out, /error\[unused-need\]/, rt);
    assert.strictEqual(r.read[MANIFEST], OLD, `${rt}: the older manifest is left byte for byte`);
  }
});

test('S4: vitest shards, a directory with an unused need places no manifest and leaves the older one (D21, D53)', LIMIT, () => {
  /** @type {Record<string, string>} */ const features = {};
  /** @type {Record<string, string>} */ const entries = {};
  for (let i = 1; i <= 3; i += 1) {
    features[`f${i}.feature`] = `Feature: F${i}\n  Scenario: s${i}\n    Given a thing\n`;
    entries[`f${i}`] = `runFeatures('features', { f${i}: (reg) => { reg.define(/^a thing$/, () => {}); } }, { only: ['f${i}'], manifest: ${JSON.stringify(MANIFEST)}, needs: [need('sandbox', ${JSON.stringify(EXPLAINED)}, () => true)] });\n`;
  }
  const r = run('vitest', { features, entries, body: '', files: { [MANIFEST]: OLD } });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.match(r.out, /error\[unused-need\]/);
  assert.strictEqual(r.read[MANIFEST], OLD, r.out);
});

test('F4: on vitest without the reporter, a call in which every scenario is unmet is red with the all-unmet line (D48)', LIMIT, () => {
  const body = `runFeatures('features', ${DEFINE}, { needs: [need('sandbox', ${JSON.stringify(EXPLAINED)}, () => false)] });\n`;
  const r = run('vitest', { features: { 'sandbox.feature': FEATURE(['@needs:sandbox']) }, body, noReporter: true });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.match(r.out, /error\[all-unmet\]: no scenario ran in "features": 1 scenario\(s\) need what this host lacks \(sandbox\)/);
  // and a call that runs something is not red
  const ok = run('vitest', { features: { 'sandbox.feature': FEATURE(['@needs:sandbox']) + COUNTER }, body, noReporter: true });
  assert.strictEqual(ok.status, 0, ok.out);
});

test('S3, S7: the all-unmet line says "and the rest are skipped" only where something else is skipped; an explanation without a stop gets one', LIMIT, () => {
  const body = `runFeatures('features', ${DEFINE}, { needs: [need('sandbox', 'These scenarios start a sandbox and this host cannot make one', () => false)] });\n`;
  const alone = run('Node', { features: { 'sandbox.feature': FEATURE(['@needs:sandbox']) }, body });
  assert.match(alone.out, /error\[all-unmet\]/, alone.out);
  assert.ok(!/the rest are skipped/.test(alone.out), alone.out);
  const beside = run('Node', { features: { 'sandbox.feature': FEATURE(['@needs:sandbox']) + `  @skip\n  Scenario: the counter is saved\n    Given a thing\n` }, body });
  assert.match(beside.out, /1 scenario\(s\) need what this host lacks \(sandbox\) and the rest are skipped\./, beside.out);
  assert.match(beside.out, /It needs sandbox: These scenarios start a sandbox and this host cannot make one\./, 'the stop is added');
});

test('S2: a need tag repeated on one scenario names the need once in the line', LIMIT, () => {
  const body = `runFeatures('features', ${DEFINE}, { needs: [need('sandbox', ${JSON.stringify(EXPLAINED)}, () => false)] });\n`;
  const r = run('Node', { features: { 'sandbox.feature': FEATURE(['@needs:sandbox @needs:sandbox']) + COUNTER }, body });
  assert.strictEqual((r.out.match(/It needs sandbox:/g) ?? []).length, 1, r.out);
});

test('S6: under the reporter, a real failure outranks all-unmet', LIMIT, () => {
  const body = `import { test } from 'vitest';\ntest('a failing test of the consumer', () => { throw new Error('the consumer test fails'); });\n`
    + `runFeatures('features', ${DEFINE}, { needs: [need('sandbox', ${JSON.stringify(EXPLAINED)}, () => false)] });\n`;
  const r = run('vitest', { features: { 'sandbox.feature': FEATURE(['@needs:sandbox']) }, body });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.match(r.out, /the consumer test fails/, r.out);
  assert.ok(!/error\[all-unmet\]/.test(r.out), r.out);
});
