// @ts-check
'use strict';
// Unit 12, stage one, on the four runtimes: every row builds a small suite from
// code in a folder of its own (fixtures/needs/spawn.js) and runs it on Node,
// Bun, Deno and vitest. A refusal of a need rule must be red, name its place,
// and stop the test file there, on each (D148); user code that catches it
// changes nothing.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { runCase, feature, RUNTIMES, ROOT } = require('../fixtures/needs/spawn');
const { childBunIs } = require('../fixtures/child-env');

const INDEX = JSON.stringify(`${ROOT}/index.js`);
const EXPLAINED = 'These scenarios start a sandbox, and this host cannot make one.';
/** A step that says it ran, and a mark after the call. */
const DEFINE = `{ sandbox: (reg) => { reg.define(/^a thing$/, () => { console.log('gnt-needs: ran'); }); } }`;
const PAST = `console.log('gnt-needs: past the call');`;
const LIMIT = { timeout: 280000 };

/** @param {string} body @param {string[]} [declare] need(...) lines of needs.cjs */
function suite(body, declare) {
  return {
    files: declare ? { 'needs.cjs': `'use strict';\nconst { need } = require(${INDEX});\nmodule.exports = [\n${declare.join('\n')}\n];\n` } : {},
    body,
  };
}
const CALL = (/** @type {string} */ opts) => `runFeatures('features', ${DEFINE}, ${opts});\n${PAST}\n`;
const SANDBOX = `  need('sandbox', ${JSON.stringify(EXPLAINED)}, () => true),`;

/**
 * Red on each runtime, with the named rule at the named place, and nothing of
 * the file after the call.
 * @param {Record<string, string>} features @param {{ files: Record<string, string>, body: string }} s
 * @param {string} rule @param {string} place `file:line` @param {RegExp | string} [part]
 */
function redEverywhere(features, s, rule, place, part) {
  for (const rt of RUNTIMES) {
    const r = runCase(rt, { features, ...s });
    assert.ok(r.status !== 0 && r.status !== null, `${rt} must be red:\n${r.out}`);
    const said = place === 'run.entry' ? new RegExp(`run\\.entry\\.m?js:\\d+: error\\[${rule}\\]: `).test(r.out) : r.out.includes(`${place}: error[${rule}]: `);
    assert.ok(said, `${rt} must say ${place}: error[${rule}]:\n${r.out}`);
    if (part) assert.ok(typeof part === 'string' ? r.out.includes(part) : part.test(r.out), `${rt} must name ${part}:\n${r.out}`);
    assert.ok(!r.out.includes('gnt-needs: ran'), `${rt} must run no scenario:\n${r.out}`);
    assert.ok(!r.out.includes('gnt-needs: past the call'), `${rt} must not load past the refusal:\n${r.out}`);
  }
}

const FEATURE_AT_3 = (/** @type {string} */ line) => ({ 'sandbox.feature': `Feature: Sandboxed\n  narrative\n  ${line}\n  Scenario: a sandboxed run is confined\n    Given a thing\n` });

// D141 and D144, parts 1 to 3: no declaration is needed to refuse them.
const PARSER_ROWS = [
  '@need:sandbox', '@Needs:sandbox', '@needs:Sandbox', '@needs:', '@needs=sandbox', '@needs',
  '@need', '@Need', '@NEEDS:x', '@needs:sand_box', '@needs(x)', '@needs/x', '@needs.x', '@needs:sandbox)',
  '@needs:sandbox windows', '@smoke needs:sandbox', '@smoke need:sandbox',
];

test('a tag nearly a need tag is refused with no declaration, on each runtime, naming the tag and its line', LIMIT, () => {
  for (const row of PARSER_ROWS) {
    const part = row.split(/\s+/).find((w) => /^@needs?(?:[:=(/.]|$)/i.test(w) && w !== '@needs:sandbox')
      ?? row.split(/\s+/).find((w) => !w.startsWith('@')) ?? row;
    redEverywhere(FEATURE_AT_3(row), suite(CALL('{}')), 'near-miss-need-tag', 'features/sandbox.feature:3', part);
  }
});

test('the same tags are refused where the project declares the need', LIMIT, () => {
  for (const row of ['@need:sandbox', '@needs:sandbox windows']) {
    redEverywhere(FEATURE_AT_3(row), suite(CALL(`{ needs: require('./needs.cjs') }`), [SANDBOX]), 'near-miss-need-tag', 'features/sandbox.feature:3');
  }
});

test('a hyphen in place of the colon, and another word before the colon, are refused where the need is declared (parts 4 and 5)', LIMIT, () => {
  for (const [row, part] of [['@needs-sandbox', '@needs-sandbox'], ['@need-sandbox', '@need-sandbox'], ['@requires:sandbox', '@requires:sandbox'], ['@host:sandbox', '@host:sandbox']]) {
    redEverywhere(FEATURE_AT_3(row), suite(CALL(`{ needs: require('./needs.cjs') }`), [SANDBOX]), 'near-miss-need-tag', 'features/sandbox.feature:3', part);
  }
});

test('the same tags, where no need of that name is declared, are plain tags and nothing is said (D112)', LIMIT, () => {
  for (const row of ['@needs-sandbox', '@requires:sandbox', '@needs-review']) {
    for (const rt of RUNTIMES) {
      const r = runCase(rt, { features: FEATURE_AT_3(row), ...suite(CALL('{}')) });
      assert.strictEqual(r.status, 0, `${rt}:\n${r.out}`);
      assert.ok(!/need|error\[/i.test(r.out.replace(/gnt-needs|fixtures\/\.manifest-out\/needs-\d+-\d+/g, '')), `${rt} says nothing about needs:\n${r.out}`);
    }
  }
});

// Where a tag stands.
const AT = {
  feature: (/** @type {string} */ t) => `Feature: Sandboxed\n  ${t}\n  Scenario: a sandboxed run is confined\n    Given a thing\n`,
  scenario: (/** @type {string} */ t) => `Feature: Sandboxed\n  ${t}\n  Scenario: a sandboxed run is confined\n    Given a thing\n`,
  outline: (/** @type {string} */ t) => `Feature: Sandboxed\n  ${t}\n  Scenario Outline: a sandboxed run is confined <n>\n    Given a thing\n    Examples:\n      | n |\n      | 1 |\n`,
  examples: (/** @type {string} */ t) => `Feature: Sandboxed\n  Scenario Outline: a sandboxed run is confined <n>\n    Given a thing\n    ${t}\n    Examples:\n      | n |\n      | 1 |\n`,
};

test('a near-miss above a Feature, a Scenario, a Scenario Outline and an Examples line is refused alike', LIMIT, () => {
  for (const kind of /** @type {const} */ (['feature', 'scenario', 'outline', 'examples'])) {
    const line = kind === 'examples' ? 4 : 2;
    redEverywhere({ 'sandbox.feature': AT[kind]('@need:sandbox') }, suite(CALL('{}')), 'near-miss-need-tag', `features/sandbox.feature:${line}`);
  }
});

test('a need tag above a Feature, a Scenario and a Scenario Outline is read as a need tag; above Examples it is refused as any tag there is today', LIMIT, () => {
  for (const kind of /** @type {const} */ (['feature', 'scenario', 'outline'])) {
    for (const rt of RUNTIMES) {
      const r = runCase(rt, { features: { 'sandbox.feature': AT[kind]('@needs:sandbox') }, ...suite(CALL(`{ needs: require('./needs.cjs') }`), [SANDBOX]) });
      assert.strictEqual(r.status, 0, `${rt} ${kind}:\n${r.out}`);
    }
  }
  for (const rt of RUNTIMES) {
    const r = runCase(rt, { features: { 'sandbox.feature': AT.examples('@needs:sandbox') }, ...suite(CALL(`{ needs: require('./needs.cjs') }`), [SANDBOX]) });
    assert.notStrictEqual(r.status, 0, rt);
    // A refusal of 0.12.1, kept as it was (D79): it names the file as the system joins the folder and the name, so with
    // a backslash on Windows (unit 28, the first CI run; a named refusal of 0.13.0 names its place with `/`, part A1).
    assert.ok(r.out.includes(`${path.join('features', 'sandbox.feature')}:5: tags (@needs:sandbox) must immediately precede Feature:, Scenario:, or Scenario Outline:`), `${rt}:\n${r.out}`);
  }
});

test('undeclared-need: a need tag the call does not declare is refused, naming the tag and its line, on each runtime', LIMIT, () => {
  const s = suite(CALL('{}'));
  redEverywhere(FEATURE_AT_3('@needs:sandbox'), s, 'undeclared-need', 'features/sandbox.feature:3',
    'the tag @needs:sandbox names the need "sandbox", which the needs of "features" do not declare');
  // declared, but another need
  redEverywhere(FEATURE_AT_3('@needs:windows'), suite(CALL(`{ needs: require('./needs.cjs') }`), [SANDBOX]), 'undeclared-need', 'features/sandbox.feature:3');
});

test('undeclared-need: the entry points that take no needs, runFeatureFile and runFeature, refuse a need tag', LIMIT, () => {
  const features = FEATURE_AT_3('@needs:sandbox');
  const reg = `const { StepRegistry } = require(${INDEX});\nconst reg = new StepRegistry();\nreg.define(/^a thing$/, () => { console.log('gnt-needs: ran'); });\n`;
  for (const rt of RUNTIMES) {
    const esm = rt === 'vitest';
    const preg = esm ? `import { StepRegistry } from ${JSON.stringify(`${ROOT}/vitest.mjs`)};\nconst reg = new StepRegistry();\nreg.define(/^a thing$/, () => { console.log('gnt-needs: ran'); });\n` : reg;
    for (const [how, call] of [['runFeatureFile', `runFeatureFile('features/sandbox.feature', reg);`],
      ['runFeature', `runFeature(parseFeature(require('node:fs').readFileSync('features/sandbox.feature', 'utf8'), 'features/sandbox.feature'), reg);`]]) {
      const r = runCase(rt, { features, body: `${preg}${call}\n${PAST}\n` });
      assert.ok(r.status !== 0 && r.status !== null, `${rt} ${how}:\n${r.out}`);
      assert.ok(r.out.includes('features/sandbox.feature:3: error[undeclared-need]: '), `${rt} ${how}:\n${r.out}`);
      assert.ok(!r.out.includes('gnt-needs: ran') && !r.out.includes('gnt-needs: past the call'), `${rt} ${how}:\n${r.out}`);
    }
  }
});

test('near-miss-need-tag reaches runFeatureFile through the frame, as the refused character does', LIMIT, () => {
  const reg = `const { StepRegistry } = require(${INDEX});\nconst reg = new StepRegistry();\nreg.define(/^a thing$/, () => {});\n`;
  for (const rt of ['Node', 'Bun', 'Deno']) {
    const r = runCase(/** @type {any} */ (rt), { features: FEATURE_AT_3('@need:sandbox'), body: `${reg}try { runFeatureFile('features/sandbox.feature', reg); } catch {}\n${PAST}\n` });
    assert.ok(r.status !== 0 && r.status !== null, `${rt}: a refusal the file catches is still red:\n${r.out}`);
    assert.ok(r.out.includes('features/sandbox.feature:3: error[near-miss-need-tag]: '), `${rt}:\n${r.out}`);
  }
});

// The declaration faults, judged at the line that calls need().
const NEEDS_AT_3 = (/** @type {string} */ call) => ({ 'needs.cjs': `'use strict';\nconst { need } = require(${INDEX});\n${call}\nmodule.exports = [];\n` });
const TAGGED = FEATURE_AT_3('@needs:sandbox');

test('a declaration fault is red on each runtime, names the need and the line of need(), and the file does not load on', LIMIT, () => {
  const rows = /** @type {[string, string, string, string][]} */ ([
    ['invalid-need-name', `need('Sandbox', ${JSON.stringify(EXPLAINED)}, () => true);`, 'the need name "Sandbox"', 'sandbox'],
    ['unexplained-need', `need('sandbox', undefined, () => true);`, 'the need "sandbox" has no explanation', 'sandbox'],
    ['unexplained-need', `need('sandbox', '', () => true);`, 'the need "sandbox" has no explanation', 'sandbox'],
    ['unexplained-need', `need('sandbox', 'sandbox', () => true);`, 'the need "sandbox" is explained in one word ("sandbox")', 'sandbox'],
    ['malformed-needs', `need('sandbox', () => true);`, 'the explanation of need("sandbox", ...) is not a string', 'sandbox'],
    ['malformed-needs', `need('sandbox', ${JSON.stringify(EXPLAINED)});`, 'need("sandbox", ...) has no check', 'sandbox'],
    ['undecided-need', `need('sandbox', ${JSON.stringify(EXPLAINED)}, () => { throw new Error('no probe'); });`, 'the check of the need "sandbox" raised an error: Error: no probe', 'sandbox'],
    ['undecided-need', `need('sandbox', ${JSON.stringify(EXPLAINED)}, () => 'maybe');`, 'answered "maybe", not true or false', 'sandbox'],
    ['undecided-need', `need('sandbox', ${JSON.stringify(EXPLAINED)}, () => undefined);`, 'answered undefined, not true or false', 'sandbox'],
    ['undecided-need', `need('sandbox', ${JSON.stringify(EXPLAINED)}, async () => true);`, 'answered a promise, not true or false', 'sandbox'],
  ]);
  for (const [rule, call, part] of rows) {
    redEverywhere(TAGGED, { files: NEEDS_AT_3(call), body: `require('./needs.cjs');\n${CALL('{}')}` }, rule, 'needs.cjs:3', part);
  }
});

test('a declaration fault that user code catches, with a try around need() or around runFeatures, is still red', LIMIT, () => {
  const bad = NEEDS_AT_3(`try { need('sandbox', 'one', () => true); } catch {}`);
  for (const rt of RUNTIMES) {
    const r = runCase(rt, { features: TAGGED, files: bad, body: `try { require('./needs.cjs'); } catch {}\ntry { ${CALL('{}')} } catch {}\n${PAST}\n` });
    assert.ok(r.status !== 0 && r.status !== null, `${rt}: a refusal the file catches is still red:\n${r.out}`);
    assert.ok(r.out.includes('needs.cjs:3: error[unexplained-need]: '), `${rt}:\n${r.out}`);
  }
});

test('a need declared through a named helper is named at both lines (D119)', LIMIT, () => {
  // not a tail call: Bun drops the frame of a helper whose last act is the call (a limit unit 1 declares)
  const files = { 'needs.cjs': `'use strict';\nconst { need } = require(${INDEX});\nfunction declareIt(name) {\n  const d = need(name, 'one', () => true);\n  return d;\n}\ndeclareIt('sandbox');\nmodule.exports = [];\n` };
  for (const rt of RUNTIMES) {
    const r = runCase(rt, { features: TAGGED, files, body: `require('./needs.cjs');\n${CALL('{}')}` });
    // Bun before 1.5.0 does not show the frame of a helper at all (measured, Bun 1.4.4, with or without a tail call): the
    // place named is the line that called the helper, with no second line. The limit unit 1 declares. Bun 1.5.0 shows it
    // (unit 40).
    const said = rt === 'Bun' && !childBunIs(1, 5) ? 'needs.cjs:7: error[unexplained-need]: the need "sandbox" is explained in one word ("one")'
      : 'needs.cjs:4: error[unexplained-need]: the need "sandbox" (declared at needs.cjs:4, called from needs.cjs:7) is explained in one word ("one")';
    assert.ok(r.out.includes(said), `${rt}:\n${r.out}`);
  }
});

test('duplicate-need: one need twice in one list is refused, naming both declarations', LIMIT, () => {
  // the same name declared twice in one file, at two lines, in one list
  const files = { 'needs.cjs': `'use strict';\nconst { need } = require(${INDEX});\nmodule.exports = [\n  need('sandbox', ${JSON.stringify(EXPLAINED)}, () => true),\n  need('other', 'Two words', () => true),\n  need('sandbox', ${JSON.stringify(EXPLAINED)}, () => true),\n];\n` };
  redEverywhere(TAGGED, { files, body: CALL(`{ needs: require('./needs.cjs') }`) }, 'duplicate-need', 'needs.cjs:6',
    'the need "sandbox" is declared a second time; the first declaration is at needs.cjs:4');
});

test('duplicate-need: one need declared from two files with different checks is refused; the same declaration seen twice is not', LIMIT, () => {
  const a = `'use strict';\nconst { need } = require(${INDEX});\nmodule.exports = need('sandbox', ${JSON.stringify(EXPLAINED)}, () => true);\n`;
  const same = a.replace('module.exports', 'module.exports');
  const other = `'use strict';\nconst { need } = require(${INDEX});\nmodule.exports = need('sandbox', ${JSON.stringify(EXPLAINED)}, () => false);\n`;
  const files = { 'a.cjs': a, 'b.cjs': other, 'c.cjs': same };
  redEverywhere(TAGGED, { files, body: `require('./a.cjs');\nrequire('./b.cjs');\n${CALL('{}')}` }, 'duplicate-need', 'b.cjs:3',
    'the first declaration is at a.cjs:3');
  for (const rt of RUNTIMES) {
    // a module loaded twice, and the same text from a second file: one declaration
    const r = runCase(rt, { features: TAGGED, files, body: `const x = require('./a.cjs');\ndelete require.cache?.[require.resolve('./a.cjs')];\nconst y = require('./c.cjs');\n${CALL(`{ needs: [x] }`)}` });
    assert.strictEqual(r.status, 0, `${rt}:\n${r.out}`);
  }
});

test('malformed options: needs that is not a list of declarations, and everyNeedMet that is not true, are refused at the call', LIMIT, () => {
  const rows = /** @type {[string, string][]} */ ([
    [`{ needs: 'sandbox' }`, 'needs must be an array of need(...) declarations, got "sandbox"'],
    [`{ needs: [{ name: 'sandbox' }] }`, 'needs must be an array of need(...) declarations, got { name: \'sandbox\' }'],
    [`{ needs: [], everyNeedMet: false }`, 'everyNeedMet takes only true, got false; leave it out on a host not declared to have every need'],
    [`{ needs: [], everyNeedMet: 'yes' }`, 'everyNeedMet takes only true, got "yes"'],
  ]);
  for (const [opts, part] of rows) {
    redEverywhere(FEATURE_AT_3('@smoke'), suite(`runFeatures('features', ${DEFINE}, ${opts});\n${PAST}\n`), 'malformed-needs', 'run.entry', part);
  }
});

test('two copies of the package in one process share one registry and accept each other\'s declarations (B3 question 2)', LIMIT, () => {
  const fs = require('node:fs');
  const copy = fs.readFileSync(`${ROOT}/index.js`, 'utf8');
  const decl = (/** @type {string} */ mod, /** @type {string} */ check) => `const { need } = require(${mod});\nmodule.exports = need('sandbox', ${JSON.stringify(EXPLAINED)}, ${check});\n`;
  for (const rt of ['Node', 'Bun', 'Deno']) {
    // the same declaration made through both copies: one declaration, and a copy's own list takes the other copy's declaration
    const ok = runCase(/** @type {any} */ (rt), { features: FEATURE_AT_3('@needs:sandbox'),
      files: { 'copy.js': copy, 'a.cjs': decl(INDEX, '() => true'), 'b.cjs': decl(`'./copy.js'`, '() => true') },
      body: `const a = require('./a.cjs');\nconst b = require('./b.cjs');\n${CALL(`{ needs: [b] }`)}` });
    assert.strictEqual(ok.status, 0, `${rt}:\n${ok.out}`);
    assert.ok(ok.out.includes('gnt-needs: ran'), `${rt}: the scenario ran:\n${ok.out}`);
    // two declarations that differ, one through each copy, are one need declared from two places
    const bad = runCase(/** @type {any} */ (rt), { features: FEATURE_AT_3('@needs:sandbox'),
      files: { 'copy.js': copy, 'a.cjs': decl(INDEX, '() => true'), 'b.cjs': decl(`'./copy.js'`, '() => false') },
      body: `require('./a.cjs');\nrequire('./b.cjs');\n${CALL('{}')}` });
    assert.ok(bad.status !== 0 && bad.out.includes('b.cjs:2: error[duplicate-need]: the need "sandbox" is declared a second time; the first declaration is at a.cjs:2'), `${rt}:\n${bad.out}`);
  }
});
