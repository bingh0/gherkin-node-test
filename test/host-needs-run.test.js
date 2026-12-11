// @ts-check
'use strict';
// Unit 12, stage two: what a need does to a run, on the four runtimes. Each row
// builds a small suite in a folder of its own (fixtures/needs/spawn.js) and runs
// it. A Bun row that is a full run with a manifest runs through the Bun check
// (fixtures/needs/spawn.js, bunRoute: the merge with unit 11).
const test = require('node:test');
const assert = require('node:assert');
const { runCase, RUNTIMES, ROOT } = require('../fixtures/needs/spawn');

const INDEX = JSON.stringify(`${ROOT}/index.js`);
const EXPLAINED = 'These scenarios start a sandbox, and this host cannot make one.';
const LIMIT = { timeout: 290000 };
const MANIFEST = 'features/run-manifest.ndjson';
const DEFINE = `{ sandbox: (reg) => { reg.define(/^a thing$/, () => { console.log('gnt-needs: ran'); }); } }`;

/** @param {string[]} decl need(...) lines @returns {Record<string, string>} */
const needsFile = (decl) => ({ 'needs.cjs': `'use strict';\nconst { need } = require(${INDEX});\nmodule.exports = [\n${decl.join('\n')}\n];\n` });
const sandbox = (/** @type {string} */ answer) => `  need('sandbox', ${JSON.stringify(EXPLAINED)}, () => ${answer}),`;
const call = (/** @type {string} */ opts) => `runFeatures('features', ${DEFINE}, { needs: require('./needs.cjs'), manifest: ${JSON.stringify(MANIFEST)}${opts} });\n`;
const FEATURE = (/** @type {string[]} */ tags, /** @type {string} */ title = 'a sandboxed run is confined') =>
  `Feature: Sandboxed\n  Scenario: x0\n    Given a thing\n`.replace('  Scenario: x0\n    Given a thing\n', `${tags.map((t) => `  ${t}\n`).join('')}  Scenario: ${title}\n    Given a thing\n`);
const COUNTER = `  Scenario: the counter is saved\n    Given a thing\n`;

/** @param {Runtime} rt @param {import('../fixtures/needs/spawn').Case} c */
const run = (rt, c) => runCase(rt, { read: [MANIFEST], ...c });
/** @typedef {import('../fixtures/needs/spawn').Runtime} Runtime */

test('a scenario whose need this host lacks is not run, is reported with the need and its explanation, and is recorded unmet; the rest runs and passes (D37, D41, D56)', LIMIT, () => {
  for (const rt of RUNTIMES) {
    const r = run(rt, { features: { 'sandbox.feature': FEATURE(['@needs:sandbox']) + COUNTER }, files: needsFile([sandbox('false')]), body: call('') });
    assert.strictEqual(r.status, 0, `${rt}:\n${r.out}`);
    // vitest hides the console of a passing test: the line reaches a vitest run through the reporter's notes (claims).
    // The whole line, from its start: the file is named with `/` on every system (part A1; unit 28).
    assert.match(r.out, /^gherkin-node-test: features\/sandbox\.feature:3: unmet: "Sandboxed :: a sandboxed run is confined" was not run on this host\. It needs sandbox: These scenarios start a sandbox, and this host cannot make one\./m, `${rt}:\n${r.out}`);
    if (rt !== 'vitest') assert.strictEqual(r.out.split('gnt-needs: ran').length - 1, 1, `${rt} runs the one scenario with no need tag:\n${r.out}`);
    assert.strictEqual(r.read[MANIFEST],
      '{"run-manifest":1}\n{"file":"sandbox.feature","title":"a sandboxed run is confined","status":"unmet"}\n{"file":"sandbox.feature","title":"the counter is saved","status":"passed"}\n', rt);
  }
});

test('on a host that has the need the scenario runs and no unmet row appears; two hosts differ in that row only (D37)', LIMIT, () => {
  for (const rt of RUNTIMES) {
    const has = run(rt, { features: { 'sandbox.feature': FEATURE(['@needs:sandbox']) }, files: needsFile([sandbox('true')]), body: call('') });
    assert.strictEqual(has.status, 0, `${rt}:\n${has.out}`);
    assert.ok(!has.out.includes('unmet'), `${rt}:\n${has.out}`);
    assert.match(has.read[MANIFEST] ?? '', /"status":"passed"/, rt);
  }
});

test('a need tag beside @skip or @todo: unmet where the need is lacking, the other tag acts as today where it is had (D51)', LIMIT, () => {
  for (const rt of RUNTIMES) {
    for (const [tag, status] of [['@skip', 'skipped'], ['@todo', 'todo']]) {
      const lacking = run(rt, { features: { 'sandbox.feature': FEATURE(['@needs:sandbox', tag]) + COUNTER }, files: needsFile([sandbox('false')]), body: call('') });
      assert.strictEqual(lacking.status, 0, `${rt} ${tag}:\n${lacking.out}`);
      assert.match(lacking.read[MANIFEST] ?? '', /"title":"a sandboxed run is confined","status":"unmet"/, `${rt} ${tag}`);
      const failing = call('').replace(DEFINE, `{ sandbox: (reg) => { reg.define(/^a thing$/, () => { throw new Error('the steps fail'); }); } }`);
      const had = run(rt, { features: { 'sandbox.feature': FEATURE(['@needs:sandbox', tag]) }, files: needsFile([sandbox('true')]), body: failing });
      assert.match(had.read[MANIFEST] ?? '', new RegExp(`"title":"a sandboxed run is confined","status":"${status}"`), `${rt} ${tag}:\n${had.out}`);
    }
  }
});

test('a need tag on a feature reaches every scenario, on an outline every row, and several needs name every lacking one (D49)', LIMIT, () => {
  const outline = `Feature: Sandboxed\n  @needs:sandbox\n  Scenario Outline: row <n>\n    Given a thing\n    Examples:\n      | n |\n      | 1 |\n      | 2 |\n      | 3 |\n`;
  for (const rt of RUNTIMES) {
    const r = run(rt, { features: { 'sandbox.feature': outline + COUNTER.replace('Scenario: the', 'Scenario: a plain') }, files: needsFile([sandbox('false')]), body: call('') });
    assert.strictEqual((rt === 'vitest' ? (r.read[MANIFEST] ?? '').match(/"status":"unmet"/g) : r.out.match(/: unmet: /g) ?? []).length, 3, `${rt}:\n${r.out}`);
    const two = run(rt, {
      features: { 'sandbox.feature': FEATURE(['@needs:sandbox @needs:administrator @needs:windows']) + COUNTER },
      files: needsFile([sandbox('true'), `  need('administrator', 'These scenarios need an administrator.', () => false),`, `  need('windows', 'These scenarios need Windows.', () => false),`]),
      body: call(''),
    });
    if (rt === 'vitest') continue;
    assert.match(two.out, /It needs administrator: .* It needs windows: /, rt);
    assert.ok(!/It needs sandbox/.test(two.out), rt);
  }
});

test('a sentence with no step code in a scenario this host cannot run turns the run red; step code used only by it counts as used (D38)', LIMIT, () => {
  for (const rt of RUNTIMES) {
    const body = (/** @type {string} */ extra) => `runFeatures('features', { sandbox: (reg) => { reg.define(/^a thing$/, () => {}); ${extra} } }, { needs: require('./needs.cjs') });\n`;
    const feat = `Feature: Sandboxed\n  @needs:sandbox\n  Scenario: a sandboxed run is confined\n    Given a thing\n    Then the sandbox refuses the write\n` + COUNTER;
    const red = run(rt, { features: { 'sandbox.feature': feat }, files: needsFile([sandbox('false')]), body: body('') });
    assert.notStrictEqual(red.status, 0, `${rt}:\n${red.out}`);
    assert.match(red.out, /the sandbox refuses the write/, rt);
    const green = run(rt, { features: { 'sandbox.feature': feat }, files: needsFile([sandbox('false')]), body: body('reg.define(/^the sandbox refuses the write$/, () => {});') });
    assert.strictEqual(green.status, 0, `${rt}:\n${green.out}`);
  }
});

test('all-unmet: a run in which nothing ran is red and names the needs; a name filter that reaches only unmet scenarios too (D48)', LIMIT, () => {
  for (const rt of RUNTIMES) {
    const r = run(rt, { features: { 'sandbox.feature': FEATURE(['@needs:sandbox']) }, files: needsFile([sandbox('false')]), body: call('') });
    assert.notStrictEqual(r.status, 0, `${rt}:\n${r.out}`);
    assert.match(r.out, /error\[all-unmet\]: no scenario ran in "features": 1 scenario\(s\) need what this host lacks \(sandbox\)/, rt);
  }
  const filtered = run('Node', { features: { 'sandbox.feature': FEATURE(['@needs:sandbox']) + COUNTER }, files: needsFile([sandbox('false')]), body: call(''), args: ['--test-name-pattern=a sandboxed run'] });
  assert.notStrictEqual(filtered.status, 0, filtered.out);
  assert.match(filtered.out, /error\[all-unmet\]: no scenario ran in "features" under the name filter "a sandboxed run": 1 scenario\(s\)/);
});

test('unused-need: a declared need no tag names is red in a full run, and not under a name filter (D139)', LIMIT, () => {
  const feats = { 'sandbox.feature': FEATURE([]) };
  for (const rt of ['Node', 'Bun', 'Deno']) {
    const r = run(/** @type {Runtime} */ (rt), { features: feats, files: needsFile([sandbox('true')]), body: call('') });
    assert.notStrictEqual(r.status, 0, `${rt}:\n${r.out}`);
    assert.match(r.out, /needs\.cjs:\d+: error\[unused-need\]: the needs of "features" declare "sandbox", and no scenario in "features" carries @needs:sandbox\./, rt);
  }
  const filtered = run('Node', { features: feats, files: needsFile([sandbox('true')]), body: call(''), args: ['--test-name-pattern=a sandboxed run'] });
  assert.strictEqual(filtered.status, 0, filtered.out); // second read, F7.4: green, so the absence below is not a crash
  assert.ok(!/unused-need/.test(filtered.out), filtered.out);
});

test('everyNeedMet: nothing is skipped when every check says yes; a check that says no is red, naming the declaration (D76, D77)', LIMIT, () => {
  for (const rt of RUNTIMES) {
    const ok = run(rt, { features: { 'sandbox.feature': FEATURE(['@needs:sandbox']) }, files: needsFile([sandbox('true')]), body: call(', everyNeedMet: true') });
    assert.strictEqual(ok.status, 0, `${rt}:\n${ok.out}`);
    assert.ok(!ok.out.includes('unmet'), rt);
    const bad = run(rt, { features: { 'sandbox.feature': FEATURE(['@needs:sandbox']) + COUNTER }, files: needsFile([sandbox('false')]), body: call(', everyNeedMet: true') });
    assert.notStrictEqual(bad.status, 0, `${rt}:\n${bad.out}`);
    assert.match(bad.out, /needs\.cjs:4: error\[host-lacks-need\]: this host is declared to have every need, and the check of the need "sandbox" answered no\./, rt);
  }
});

/** Three feature files, one test file each (vitest shards); `tagged` are the indexes whose feature carries the need tag. */
function shards(/** @type {number[]} */ tagged, /** @type {string} */ opts, /** @type {string} */ answer = 'true') {
  /** @type {Record<string, string>} */ const features = {};
  /** @type {Record<string, string>} */ const entries = {};
  for (let i = 1; i <= 3; i += 1) {
    features[`f${i}.feature`] = `Feature: F${i}\n${tagged.includes(i) ? '  @needs:sandbox\n' : ''}  Scenario: s${i}\n    Given a thing\n`;
    entries[`f${i}`] = `runFeatures('features', { f${i}: (reg) => { reg.define(/^a thing$/, () => {}); } }, { only: ['f${i}'], needs: [need('sandbox', ${JSON.stringify(EXPLAINED)}, () => ${answer})]${opts} });\n`;
  }
  return { features, entries, body: '', args: [] };
}

test('vitest, a directory as a whole: a need used by one of three test files is judged used and declared; unused anywhere is red once (D53, D139)', LIMIT, () => {
  for (const tagged of [[1], [3]]) {
    const r = run('vitest', shards(tagged, ''));
    assert.strictEqual(r.status, 0, `tagged ${tagged}:\n${r.out}`);
    assert.ok(!/unused-need|undeclared-need/.test(r.out), r.out);
  }
  const none = run('vitest', shards([], ''));
  assert.notStrictEqual(none.status, 0, none.out);
  assert.strictEqual((none.out.match(/error\[unused-need\]/g) ?? []).length, 1, `once for the directory:\n${none.out}`);
});

test('vitest, a directory as a whole: a host said to have everything is red once, naming the declaration, when a check answers no (D77)', LIMIT, () => {
  const r = run('vitest', shards([2], ', everyNeedMet: true', 'false'));
  assert.notStrictEqual(r.status, 0, r.out);
  assert.strictEqual((r.out.match(/error\[host-lacks-need\]/g) ?? []).length, 1, `once:\n${r.out}`);
  assert.match(r.out, /sandbox/);
  const ok = run('vitest', shards([2], ', everyNeedMet: true', 'true'));
  assert.strictEqual(ok.status, 0, ok.out);
});

test('host-lacks-need and unused-need are red whatever user code does around the call: a try around runFeatures, on each runtime (Deno at load included)', LIMIT, () => {
  const swallowed = (/** @type {string} */ opts) => `try {\n  ${call(opts).trim()}\n} catch (e) { console.log('gnt-needs: caught'); }\n`;
  for (const rt of RUNTIMES) {
    const lacks = run(rt, { features: { 'sandbox.feature': FEATURE(['@needs:sandbox']) + COUNTER }, files: needsFile([sandbox('false')]), body: swallowed(', everyNeedMet: true') });
    assert.notStrictEqual(lacks.status, 0, `${rt}:\n${lacks.out}`);
    assert.match(lacks.out, /error\[host-lacks-need\]/, rt);
    const unused = run(rt, { features: { 'sandbox.feature': FEATURE([]) }, files: needsFile([sandbox('true')]), body: swallowed('') });
    assert.notStrictEqual(unused.status, 0, `${rt}:\n${unused.out}`);
    assert.match(unused.out, /error\[unused-need\]/, rt);
  }
});

test('the entry points that take no needs never mark a scenario unmet: runFeatureFile on a feature with a need tag is refused (undeclared-need), none is skipped', LIMIT, () => {
  for (const rt of RUNTIMES) {
    const r = run(rt, { features: { 'sandbox.feature': FEATURE(['@needs:sandbox']) }, files: needsFile([sandbox('false')]),
      body: `const reg = new (require(${INDEX}).StepRegistry)();\nreg.define(/^a thing$/, () => {});\nrunFeatureFile('features/sandbox.feature', reg);\n` });
    assert.notStrictEqual(r.status, 0, `${rt}:\n${r.out}`);
    assert.ok(/error\[undeclared-need\]/.test(r.out) && !/unmet/.test(r.out), `${rt}:\n${r.out}`);
  }
});
