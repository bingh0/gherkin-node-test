// @ts-check
'use strict';
// Unit 12, after the second read (scope/0.13/reviews/unit-12-second-read.md): each test reproduces one claim that
// held when it was built and run (named by the claim's number there: F1.1, F1.2, F1.4, F1.5, F1.6, F2.1, F2.3, F3.1,
// F3.2, F4.1). Every one failed on the code before the fix.
const test = require('node:test');
const assert = require('node:assert');
const { runCase, ROOT } = require('../fixtures/needs/spawn');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const INDEX = JSON.stringify(`${ROOT}/index.js`);
const EXPLAINED = 'These scenarios start a sandbox, and this host cannot make one.';
const LIMIT = { timeout: 290000 };
const DEFINE = `{ sandbox: (reg) => { reg.define(/^a thing$/, () => {}); } }`;
const FEATURE = (/** @type {string[]} */ tags) => `Feature: Sandboxed\n${tags.map((t) => `  ${t}\n`).join('')}  Scenario: a sandboxed run is confined\n    Given a thing\n`;
const COUNTER = `  Scenario: the counter is saved\n    Given a thing\n`;
const OUT = path.join(ROOT, 'fixtures', '.manifest-out');

/**
 * Run a script of files in a folder of its own on Node; the folder is removed.
 * @param {Record<string, string>} files @param {string} main @param {string[]} [args]
 */
function script(files, main, args = []) {
  const dir = path.join(OUT, `second-${process.pid}-${Math.random().toString(36).slice(2)}`);
  fs.mkdirSync(dir, { recursive: true });
  for (const [n, t] of Object.entries(files)) fs.writeFileSync(path.join(dir, n), t);
  try {
    const r = spawnSync('node', [...args, main], { cwd: dir, encoding: 'utf8' });
    return { status: r.status, out: r.stdout + r.stderr };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

test('F1.1: an unused-need refusal raised in the check test is shown by that test: no second line, no second failure (D152)', LIMIT, () => {
  const body = `runFeatures('features', ${DEFINE}, { needs: [need('sandbox', ${JSON.stringify(EXPLAINED)}, () => true)] });\n`;
  for (const rt of /** @type {const} */ (['Node', 'Bun', 'Deno'])) {
    const r = runCase(rt, { features: { 'sandbox.feature': FEATURE([]) + COUNTER }, body });
    assert.notStrictEqual(r.status, 0, `${rt}:\n${r.out}`);
    assert.match(r.out, /error\[unused-need\]/, rt);
    assert.ok(!/no failing test of the runner's own showed it/.test(r.out), `${rt}: the guard fired:\n${r.out}`);
    assert.ok(!/^gherkin-node-test: .*error\[unused-need\]/m.test(r.out), `${rt}: the guard printed the line again:\n${r.out}`);
  }
});

test('F1.1: on vitest, a whole-directory unused-need leaves the sibling directory its manifest (no unhandled error)', LIMIT, () => {
  const OLD = '{"run-manifest":1}\n{"file":"old.feature","title":"an older account","status":"passed"}\n';
  const entries = {
    bad: `runFeatures('bad', ${DEFINE}, { needs: [need('sandbox', ${JSON.stringify(EXPLAINED)}, () => true)] });\n`,
    // Its own definer: under DEFINE's name the directory was red itself, and since D185 a red call with no failed
    // row places nothing.
    good: `runFeatures('good', ${DEFINE.replace('sandbox', 'good')}, { manifest: 'good/m.ndjson' });\n`,
  };
  const files = {
    'bad/bad.feature': 'Feature: Bad\n  Scenario: s\n    Given a thing\n',
    'good/good.feature': 'Feature: Good\n  Scenario: g\n    Given a thing\n',
    'good/m.ndjson': OLD,
  };
  const r = runCase('vitest', { entries, body: '', files, read: ['good/m.ndjson'] });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.match(r.out, /error\[unused-need\]/, r.out);
  assert.ok(!/Unhandled/i.test(r.out), r.out);
  assert.notStrictEqual(r.read['good/m.ndjson'], OLD, `the healthy directory places its manifest:\n${r.out}`);
});

test('F1.2: invalid-need-name names the helper and its caller, as the other declaration faults do (D119, A3)', LIMIT, () => {
  const r = script({
    'needs.js': `const { need } = require(${INDEX});\nfunction make(n) { const d = need(n, 'These scenarios need a sandbox.', () => true); return d; }\nmodule.exports = [make('BadName')];\n`,
    'run.js': `require('./needs.js');\n`,
  }, 'run.js');
  assert.match(r.out, /error\[invalid-need-name\]: the need name "BadName" \(declared at needs\.js:2, called from needs\.js:3\) cannot be written/, r.out);
});

test('F1.4: on vitest the all-unmet line says "and the rest are skipped" when a @skip scenario sits beside the unmet one', LIMIT, () => {
  const body = `runFeatures('features', ${DEFINE}, { needs: [need('sandbox', ${JSON.stringify(EXPLAINED)}, () => false)] });\n`;
  const r = runCase('vitest', { features: { 'sandbox.feature': FEATURE(['@needs:sandbox']) + `  @skip\n  Scenario: the counter is saved\n    Given a thing\n` }, body });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.match(r.out, /1 scenario\(s\) need what this host lacks \(sandbox\) and the rest are skipped\./, r.out);
});

test('F1.5: the failing check of a bound runner carries the line without the runner prefix (A1)', LIMIT, () => {
  const body = `runFeatures('features', ${DEFINE}, { needs: [need('sandbox', ${JSON.stringify(EXPLAINED)}, () => false)] });\n`;
  const r = runCase('vitest', { features: { 'sandbox.feature': FEATURE(['@needs:sandbox']) }, body, noReporter: true });
  assert.match(r.out, /error\[all-unmet\]/, r.out);
  assert.ok(!/Error: gherkin-node-test: error\[all-unmet\]/.test(r.out), r.out);
});

test('F1.6: a check that throws an object with no prototype is undecided-need, not a TypeError (D50)', LIMIT, () => {
  const r = script({
    'run.js': `const { need } = require(${INDEX});\nneed('sandbox', ${JSON.stringify(EXPLAINED)}, () => { throw Object.create(null); });\n`,
  }, 'run.js');
  assert.match(r.out, /error\[undecided-need\]/, r.out);
  assert.ok(!/Cannot convert object to primitive/.test(r.out), r.out);
});

test('F2.1: a helper reached across an await names its caller (the caller frame has no parentheses: "at async file://...")', LIMIT, () => {
  const r = script({
    // An ES module is imported by a file URL: on Windows an absolute path ("D:\\...") is no import specifier.
    'helper.mjs': `import { need } from ${JSON.stringify(require('node:url').pathToFileURL(`${ROOT}/index.js`).href)};\nexport async function declareNeed(name) { await Promise.resolve(); return need(name, 'one', () => true); }\n`,
    'run.mjs': `import { declareNeed } from './helper.mjs';\nawait declareNeed('sandbox');\n`,
  }, 'run.mjs');
  assert.match(r.out, /\(declared at helper\.mjs:2, called from run\.mjs:2\)/, r.out);
});

test('F2.3: a static block is the top level of its class, not a helper', LIMIT, () => {
  const r = script({
    'needs.js': `const { need } = require(${INDEX});\nclass N { static { need('sandbox', 'one', () => true); } }\n`,
    'run.js': `require('./needs.js');\n`,
  }, 'run.js');
  assert.match(r.out, /error\[unexplained-need\]/, r.out);
  assert.ok(!/called from/.test(r.out), r.out);
});

test('F3.1: two copies of the package declaring one need differently in one load are duplicate-need (D146, B3 q2)', LIMIT, () => {
  const r = script({
    'copy.js': fs.readFileSync(path.join(ROOT, 'index.js'), 'utf8'),
    'run.js': `const a = require(${INDEX});\nconst b = require('./copy.js');\n`
      + `a.need('sandbox', 'First wording for sandbox.', () => true);\nb.need('sandbox', 'Second wording for sandbox.', () => false);\n`,
  }, 'run.js');
  assert.notStrictEqual(r.status, 0, r.out);
  assert.match(r.out, /error\[duplicate-need\]/, r.out);
});

test('F3.2: a helper shared by two test files loaded in turn does not exempt a different declaration from a different place (D146)', LIMIT, () => {
  const r = script({
    'helper.js': `const { need } = require(${INDEX});\nexports.make = (name, exp, fn) => { const d = need(name, exp, fn); return d; };\n`,
    'a.js': `const { make } = require('./helper.js');\nmake('sandbox', 'Dir A needs a sandbox.', () => true);\n`,
    'b.js': `const { make } = require('./helper.js');\nmake('sandbox', 'Dir B needs a sandbox.', () => false);\n`,
    'run.js': `require('./a.js');\nsetImmediate(() => { try { require('./b.js'); console.log('b: ok'); } catch (e) { console.log('b: ' + /error\\[([a-z-]+)\\]/.exec(e.message)[1]); } process.exit(0); });\n`,
  }, 'run.js');
  assert.match(r.out, /b: duplicate-need/, r.out);
});

test('F4.1: a filter that reached a scenario with no step code is D32, not all-unmet, though an unmet scenario sits in the directory', LIMIT, () => {
  const body = `runFeatures('features', ${DEFINE}, { needs: [need('sandbox', ${JSON.stringify(EXPLAINED)}, () => false)] });\n`;
  const features = { 'sandbox.feature': FEATURE(['@needs:sandbox']) + `  Scenario: unbound thing\n    Given no code exists for this\n` };
  const r = runCase('Node', { features, body, args: ['--test-name-pattern=unbound thing'] });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.match(r.out, /has no step code and is in no debt register/, r.out);
  assert.ok(!/error\[all-unmet\]/.test(r.out), r.out);
});

test('F7.1: every unit-12 row of the D71 outline is run here, since the outline is held and its rows never run elsewhere', LIMIT, async () => {
  const { NAMED_REFUSALS } = require('./steps/how-a-refusal-arrives.steps');
  const names = ['undeclared-need', 'unexplained-need', 'undecided-need', 'near-miss-need-tag', 'duplicate-need', 'host-lacks-need', 'all-unmet'];
  const rows = NAMED_REFUSALS.filter((/** @type {{ name: string }} */ r) => names.includes(r.name));
  assert.strictEqual(rows.length, names.length, 'one row for each name');
  for (const row of rows) {
    const out = await row.holds();
    assert.ok(out.includes(`error[${row.name}]: `), `${row.name}:\n${out}`);
  }
});

test('F7.3: the marker file of the host-needs steps is written by a scenario that runs, on each runtime (the positive companion of its absences)', LIMIT, () => {
  const { RUNTIMES } = require('../fixtures/needs/spawn');
  const mark = (/** @type {string} */ w) => `require('node:fs').appendFileSync('gnt-ran.txt', '${w}\\n');`;
  const body = `runFeatures('features', { sandbox: (reg) => { reg.define(/^a thing$/, () => { ${mark('ran')} }); } }, {});\n${mark('past')}\n`;
  for (const rt of RUNTIMES) {
    const r = runCase(rt, { features: { 'sandbox.feature': FEATURE([]) }, body, read: ['gnt-ran.txt'] });
    assert.strictEqual(r.status, 0, `${rt}:\n${r.out}`);
    assert.ok((r.read['gnt-ran.txt'] ?? '').includes('ran') && (r.read['gnt-ran.txt'] ?? '').includes('past'), `${rt}: ${r.read['gnt-ran.txt']}\n${r.out}`);
  }
});

test('F2.3: on vitest, a need declared inside describe(name, function named() {}) does not name a line of vitest as its caller', LIMIT, () => {
  const body = `import { describe } from 'vitest';\ndescribe('box', function boxSuite() { need('sandbox', 'one', () => true); });\n`;
  const r = runCase('vitest', { body });
  assert.match(r.out, /error\[unexplained-need\]/, r.out);
  assert.ok(!/node_modules/.test(r.out), r.out);
});

test('F4.3: on vitest shards, a host-lacks-need run does not add all-unmet beside it (D61)', LIMIT, () => {
  const entries = { f1: `runFeatures('features', { f1: (reg) => { reg.define(/^a thing$/, () => {}); } }, { only: ['f1'], needs: [need('sandbox', ${JSON.stringify(EXPLAINED)}, () => false)], everyNeedMet: true });\n` };
  const features = { 'f1.feature': FEATURE(['@needs:sandbox']) };
  const r = runCase('vitest', { entries, features, body: '' });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.match(r.out, /error\[host-lacks-need\]/, r.out);
  assert.ok(!/error\[all-unmet\]/.test(r.out), r.out);
});

test('F4.1: on vitest, a filter that reached a scenario with no step code is D32, not all-unmet', LIMIT, () => {
  const body = `runFeatures('features', ${DEFINE}, { needs: [need('sandbox', ${JSON.stringify(EXPLAINED)}, () => false)] });\n`;
  const features = { 'sandbox.feature': FEATURE(['@needs:sandbox']) + `  Scenario: unbound thing\n    Given no code exists for this\n` };
  const r = runCase('vitest', { features, body, args: ['-t', 'unbound thing'] });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.match(r.out, /has no step code and is in no debt register/, r.out);
  assert.ok(!/error\[all-unmet\]/.test(r.out), r.out);
});
